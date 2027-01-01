'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  FolderArchive,
  Link2,
  Plus,
  ExternalLink,
  Copy,
  Check,
  Trash2,
  Edit3,
  Upload,
  Download,
  Image as ImageIcon,
  Film,
  FileArchive,
  Search,
  RefreshCw,
  ShieldCheck,
  X,
  Save,
  Sparkles,
} from 'lucide-react';

interface Brand {
  id: string;
  name: string;
  slug: string;
  handle: string;
}

interface StorageLink {
  id: string;
  title: string;
  url: string;
  category: string;
  brandId: string | null;
  brand: Brand | null;
  notes: string | null;
  createdAt: string;
}

interface StorageAsset {
  id: string;
  brandId: string;
  brand: Brand;
  contentItemId: string | null;
  title: string;
  url: string;
  fileName: string | null;
  category: 'IMAGE' | 'VIDEO' | 'OTHER';
  source: 'UPLOAD' | 'APPROVED_POST';
  approvedAt: string | null;
  notes: string | null;
  createdAt: string;
}

const LINK_CATEGORIES = ['General', 'Drive', 'Reference', 'Design', 'Audio', 'Tool'];

function getDownloadUrl(url: string): string {
  if (url.startsWith('/api/uploads/')) {
    return url.includes('?') ? `${url}&download=1` : `${url}?download=1`;
  }
  return url;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function StoragePageInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'media' ? 'media' : 'links';
  const initialBrandParam = searchParams.get('brand') || '';

  const [activeTab, setActiveTab] = useState<'links' | 'media'>(initialTab);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [links, setLinks] = useState<StorageLink[]>([]);
  const [assets, setAssets] = useState<StorageAsset[]>([]);
  const [loading, setLoading] = useState(true);

  // Links state
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkBrandId, setLinkBrandId] = useState('GENERAL');
  const [linkCategory, setLinkCategory] = useState('General');
  const [linkNotes, setLinkNotes] = useState('');
  const [linkError, setLinkError] = useState('');
  const [savingLink, setSavingLink] = useState(false);
  const [linkSearch, setLinkSearch] = useState('');
  const [filterLinkBrand, setFilterLinkBrand] = useState('ALL');
  const [filterLinkCat, setFilterLinkCat] = useState('ALL');
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [editLinkDraft, setEditLinkDraft] = useState({
    title: '',
    url: '',
    category: 'General',
    brandId: 'GENERAL',
    notes: '',
  });

  // Media archive state
  const [selectedBrandId, setSelectedBrandId] = useState('');
  const [mediaDocTab, setMediaDocTab] = useState<'IMAGE' | 'VIDEO' | 'OTHER'>('IMAGE');
  const [uploadTitle, setUploadTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [mediaSearch, setMediaSearch] = useState('');
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [editAssetTitle, setEditAssetTitle] = useState('');
  const [lightboxAsset, setLightboxAsset] = useState<StorageAsset | null>(null);

  // Copy feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const loadAll = async () => {
    try {
      const [brandsRes, linksRes, assetsRes] = await Promise.all([
        fetch('/api/brands'),
        fetch('/api/storage/links'),
        fetch('/api/storage/assets'),
      ]);
      const [brandsData, linksData, assetsData] = await Promise.all([
        brandsRes.json(),
        linksRes.json(),
        assetsRes.json(),
      ]);

      const fetchedBrands: Brand[] = brandsData.brands || [];
      setBrands(fetchedBrands);
      setLinks(linksData.links || []);
      setAssets(assetsData.assets || []);

      if (fetchedBrands.length > 0) {
        setSelectedBrandId((prev) => {
          if (prev && fetchedBrands.some((b) => b.id === prev)) return prev;
          if (initialBrandParam) {
            const matched = fetchedBrands.find(
              (b) => b.slug === initialBrandParam || b.id === initialBrandParam
            );
            if (matched) return matched.id;
          }
          return fetchedBrands[0].id;
        });
      }
    } catch (err) {
      console.error('Failed to load storage:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCopy = async (text: string, id: string) => {
    try {
      const absolute =
        text.startsWith('/') && typeof window !== 'undefined'
          ? `${window.location.origin}${text}`
          : text;
      await navigator.clipboard.writeText(absolute);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      showToast('Could not copy to clipboard');
    }
  };

  // --- Link actions ---
  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError('');
    if (!linkTitle.trim() || !linkUrl.trim()) {
      setLinkError('Please enter both a title and a link.');
      return;
    }

    setSavingLink(true);
    try {
      const res = await fetch('/api/storage/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: linkTitle.trim(),
          url: linkUrl.trim(),
          category: linkCategory,
          brandId: linkBrandId,
          notes: linkNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLinkError(data.error || 'Could not save link.');
        return;
      }
      setLinks((prev) => [data.link, ...prev]);
      setLinkTitle('');
      setLinkUrl('');
      setLinkNotes('');
      showToast(`Saved link "${data.link.title}"`);
      titleInputRef.current?.focus();
    } catch {
      setLinkError('Network error while saving link.');
    } finally {
      setSavingLink(false);
    }
  };

  const startEditLink = (link: StorageLink) => {
    setEditingLinkId(link.id);
    setEditLinkDraft({
      title: link.title,
      url: link.url,
      category: link.category,
      brandId: link.brandId || 'GENERAL',
      notes: link.notes || '',
    });
  };

  const handleSaveEditLink = async (id: string) => {
    try {
      const res = await fetch(`/api/storage/links/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editLinkDraft),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update link');
        return;
      }
      setLinks((prev) => prev.map((l) => (l.id === id ? data.link : l)));
      setEditingLinkId(null);
      showToast('Link updated');
    } catch {
      showToast('Failed to update link');
    }
  };

  const handleDeleteLink = async (id: string) => {
    try {
      const res = await fetch(`/api/storage/links/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setLinks((prev) => prev.filter((l) => l.id !== id));
        showToast('Link removed');
      }
    } catch {
      showToast('Could not delete link');
    }
  };

  // --- Media Archive actions ---
  const uploadFilesToBrand = async (files: FileList | File[]) => {
    if (!selectedBrandId) {
      showToast('Please add or select a brand account first.');
      return;
    }
    const list = Array.from(files);
    if (list.length === 0) return;

    setIsUploading(true);
    let savedImages = 0;
    let savedVideos = 0;
    let savedOther = 0;

    try {
      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        const formData = new FormData();
        formData.append('file', file);

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok || !uploadData.url) continue;

        const assetTitle = uploadTitle.trim()
          ? list.length > 1
            ? `${uploadTitle.trim()} (${i + 1})`
            : uploadTitle.trim()
          : file.name;

        const saveRes = await fetch('/api/storage/assets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brandId: selectedBrandId,
            title: assetTitle,
            url: uploadData.url,
            fileName: uploadData.fileName || file.name,
            mimeType: uploadData.type || file.type,
          }),
        });
        const saveData = await saveRes.json();
        if (saveRes.ok && saveData.asset) {
          setAssets((prev) => {
            if (prev.some((a) => a.id === saveData.asset.id)) return prev;
            return [saveData.asset, ...prev];
          });
          if (saveData.asset.category === 'VIDEO') savedVideos++;
          else if (saveData.asset.category === 'IMAGE') savedImages++;
          else savedOther++;
        }
      }

      setUploadTitle('');
      if (savedVideos > 0 && savedImages === 0) setMediaDocTab('VIDEO');
      else if (savedOther > 0 && savedImages === 0 && savedVideos === 0) setMediaDocTab('OTHER');
      else if (savedImages > 0) setMediaDocTab('IMAGE');

      const total = savedImages + savedVideos + savedOther;
      if (total > 0) {
        const parts = [];
        if (savedImages > 0) parts.push(`${savedImages} image${savedImages > 1 ? 's' : ''}`);
        if (savedVideos > 0) parts.push(`${savedVideos} video${savedVideos > 1 ? 's' : ''}`);
        if (savedOther > 0) parts.push(`${savedOther} file${savedOther > 1 ? 's' : ''}`);
        showToast(`Saved ${parts.join(', ')} into ${selectedBrand?.name || 'account'} Storage`);
      }
    } catch (err) {
      console.error('Upload to storage failed:', err);
      showToast('Upload failed. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSyncApproved = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/storage/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sync_approved',
          brandId: selectedBrandId || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        await loadAll();
        if (data.savedCount > 0) {
          showToast(
            `Synced ${data.savedCount} new approved/posted asset${data.savedCount > 1 ? 's' : ''} into Storage!`
          );
        } else {
          showToast('Everything approved/posted is already saved in Storage.');
        }
      }
    } catch {
      showToast('Could not sync approved posts.');
    } finally {
      setSyncing(false);
    }
  };

  const handleRenameAsset = async (id: string) => {
    if (!editAssetTitle.trim()) return;
    try {
      const res = await fetch(`/api/storage/assets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editAssetTitle.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.asset) {
        setAssets((prev) => prev.map((a) => (a.id === id ? data.asset : a)));
        setEditingAssetId(null);
        showToast('Title updated');
      }
    } catch {
      showToast('Could not rename asset');
    }
  };

  const handleDeleteAsset = async (id: string) => {
    try {
      const res = await fetch(`/api/storage/assets/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setAssets((prev) => prev.filter((a) => a.id !== id));
        if (lightboxAsset?.id === id) setLightboxAsset(null);
        showToast('Removed from Storage');
      }
    } catch {
      showToast('Could not delete asset');
    }
  };

  // --- Computed ---
  const selectedBrand = brands.find((b) => b.id === selectedBrandId) || null;
  const totalImages = assets.filter((a) => a.category === 'IMAGE').length;
  const totalVideos = assets.filter((a) => a.category === 'VIDEO').length;

  const filteredLinks = links.filter((link) => {
    if (filterLinkBrand === 'GENERAL' && link.brandId !== null) return false;
    if (filterLinkBrand !== 'ALL' && filterLinkBrand !== 'GENERAL' && link.brandId !== filterLinkBrand)
      return false;
    if (filterLinkCat !== 'ALL' && link.category !== filterLinkCat) return false;
    if (linkSearch.trim()) {
      const q = linkSearch.toLowerCase();
      return (
        link.title.toLowerCase().includes(q) ||
        link.url.toLowerCase().includes(q) ||
        (link.notes || '').toLowerCase().includes(q) ||
        (link.brand?.name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const brandAssets = assets.filter((a) => a.brandId === selectedBrandId);
  const brandImageCount = brandAssets.filter((a) => a.category === 'IMAGE').length;
  const brandVideoCount = brandAssets.filter((a) => a.category === 'VIDEO').length;
  const brandOtherCount = brandAssets.filter((a) => a.category === 'OTHER').length;

  const visibleAssets = brandAssets.filter((a) => {
    if (a.category !== mediaDocTab) return false;
    if (mediaSearch.trim()) {
      const q = mediaSearch.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        (a.fileName || '').toLowerCase().includes(q) ||
        (a.notes || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (loading) {
    return (
      <div className="py-20 text-center text-[#093189] font-medium flex flex-col items-center gap-3">
        <RefreshCw size={24} className="animate-spin text-[#FC0500]" />
        <span>Loading Storage...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header / Hero Card */}
      <div className="bg-white rounded-3xl border border-[#E5DCB8] p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#093189] text-[#FDF7E1] flex items-center justify-center shadow-md shrink-0">
            <FolderArchive size={24} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-dusken font-bold text-[#093189] leading-tight">
              Storage
            </h1>
            <p className="text-xs sm:text-sm text-[#1644A8] mt-0.5">
              Save important links with titles, and archive posters &amp; videos for every account.
              Approved &amp; posted media auto-saves into each account&apos;s Images or Videos doc.
            </p>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
          <div className="bg-[#FDF7E1] border border-[#E5DCB8] rounded-2xl px-3 py-2 text-center">
            <div className="text-lg font-anton text-[#093189] leading-none">{links.length}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mt-1">
              Links
            </div>
          </div>
          <div className="bg-[#FDF7E1] border border-[#E5DCB8] rounded-2xl px-3 py-2 text-center">
            <div className="text-lg font-anton text-[#093189] leading-none">{totalImages}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mt-1">
              Images
            </div>
          </div>
          <div className="bg-[#FDF7E1] border border-[#E5DCB8] rounded-2xl px-3 py-2 text-center">
            <div className="text-lg font-anton text-[#093189] leading-none">{totalVideos}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mt-1">
              Videos
            </div>
          </div>
        </div>
      </div>

      {/* Toast Message */}
      {statusMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#093189] text-[#FDF7E1] px-4 py-2.5 rounded-2xl shadow-xl border border-[#FDF7E1]/20 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <Sparkles size={15} className="text-[#FC0500]" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Main Mode Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-[#E4EAF7] border border-[#C5D3F0] gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('links')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition ${
            activeTab === 'links'
              ? 'bg-[#093189] text-[#FDF7E1] shadow-sm'
              : 'text-[#093189] hover:bg-white/60'
          }`}
        >
          <Link2 size={15} />
          <span>Links</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
              activeTab === 'links' ? 'bg-white/20 text-[#FDF7E1]' : 'bg-white text-[#093189]'
            }`}
          >
            {links.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('media')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition ${
            activeTab === 'media'
              ? 'bg-[#093189] text-[#FDF7E1] shadow-sm'
              : 'text-[#093189] hover:bg-white/60'
          }`}
        >
          <ImageIcon size={15} />
          <span>Posters &amp; Videos</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
              activeTab === 'media' ? 'bg-white/20 text-[#FDF7E1]' : 'bg-white text-[#093189]'
            }`}
          >
            {assets.length}
          </span>
        </button>
      </div>

      {/* ===================== LINKS TAB ===================== */}
      {activeTab === 'links' && (
        <div className="space-y-5">
          {/* Quick Add Link Form */}
          <form
            onSubmit={handleAddLink}
            className="bg-white rounded-3xl border border-[#C5D3F0] p-5 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-anton uppercase tracking-wider text-[#093189]">
              <Plus size={14} className="text-[#FC0500]" />
              <span>Add a new link</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-[#1644A8] mb-1">
                  Title
                </label>
                <input
                  ref={titleInputRef}
                  type="text"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder="e.g. Nastea Raw Footage Drive"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDF7E1]/60 border border-[#C5D3F0] text-sm text-[#04153B] placeholder:text-[#4B72C9]/70 focus:outline-none focus:ring-2 focus:ring-[#093189]"
                />
              </div>

              <div className="md:col-span-5">
                <label className="block text-[11px] font-semibold text-[#1644A8] mb-1">
                  Link URL
                </label>
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDF7E1]/60 border border-[#C5D3F0] text-sm text-[#04153B] placeholder:text-[#4B72C9]/70 focus:outline-none focus:ring-2 focus:ring-[#093189]"
                />
              </div>

              <div className="md:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={savingLink}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#093189] hover:bg-[#06215E] disabled:opacity-60 text-[#FDF7E1] font-bold text-sm flex items-center justify-center gap-2 transition shadow-sm"
                >
                  <Plus size={16} />
                  <span>{savingLink ? 'Saving...' : 'Add Link'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-[#1644A8] mb-1">
                  Account (optional)
                </label>
                <select
                  value={linkBrandId}
                  onChange={(e) => setLinkBrandId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF5E4] border border-[#E5DCB8] text-xs font-medium text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                >
                  <option value="GENERAL">All brands / General</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#1644A8] mb-1">
                  Tag (optional)
                </label>
                <select
                  value={linkCategory}
                  onChange={(e) => setLinkCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF5E4] border border-[#E5DCB8] text-xs font-medium text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                >
                  {LINK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#1644A8] mb-1">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={linkNotes}
                  onChange={(e) => setLinkNotes(e.target.value)}
                  placeholder="Short description..."
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF5E4] border border-[#E5DCB8] text-xs text-[#04153B] placeholder:text-[#4B72C9]/60 focus:outline-none focus:ring-2 focus:ring-[#093189]"
                />
              </div>
            </div>

            {linkError && (
              <p className="text-xs font-semibold text-[#FC0500]">{linkError}</p>
            )}
          </form>

          {/* Search & Filter Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4B72C9]"
              />
              <input
                type="text"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
                placeholder="Search saved links..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E5DCB8] text-xs sm:text-sm text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={filterLinkBrand}
                onChange={(e) => setFilterLinkBrand(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#E5DCB8] text-xs font-semibold text-[#093189]"
              >
                <option value="ALL">All accounts</option>
                <option value="GENERAL">General only</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>

              <select
                value={filterLinkCat}
                onChange={(e) => setFilterLinkCat(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#E5DCB8] text-xs font-semibold text-[#093189]"
              >
                <option value="ALL">All tags</option>
                {LINK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Saved Links List */}
          {filteredLinks.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-[#C5D3F0] p-10 text-center space-y-2">
              <Link2 size={28} className="mx-auto text-[#8DA9E3]" />
              <div className="text-sm font-bold text-[#093189]">
                {links.length === 0 ? 'No links saved yet' : 'No links match your search'}
              </div>
              <p className="text-xs text-[#4B72C9]">
                Add any Drive link, Canva file, reference reel, or resource above with a title.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredLinks.map((link) => {
                const isEditing = editingLinkId === link.id;
                return (
                  <div
                    key={link.id}
                    className="bg-white rounded-2xl border border-[#E5DCB8] hover:border-[#093189]/40 p-4 shadow-xs transition flex flex-col justify-between gap-3"
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={editLinkDraft.title}
                          onChange={(e) =>
                            setEditLinkDraft((p) => ({ ...p, title: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-[#C5D3F0] text-sm font-semibold text-[#04153B]"
                        />
                        <input
                          type="text"
                          value={editLinkDraft.url}
                          onChange={(e) =>
                            setEditLinkDraft((p) => ({ ...p, url: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-[#C5D3F0] text-xs font-mono text-[#04153B]"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={editLinkDraft.brandId}
                            onChange={(e) =>
                              setEditLinkDraft((p) => ({ ...p, brandId: e.target.value }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#E5DCB8] text-xs"
                          >
                            <option value="GENERAL">General</option>
                            {brands.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editLinkDraft.category}
                            onChange={(e) =>
                              setEditLinkDraft((p) => ({ ...p, category: e.target.value }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#E5DCB8] text-xs"
                          >
                            {LINK_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input
                          type="text"
                          value={editLinkDraft.notes}
                          onChange={(e) =>
                            setEditLinkDraft((p) => ({ ...p, notes: e.target.value }))
                          }
                          placeholder="Notes (optional)"
                          className="w-full px-3 py-1.5 rounded-lg border border-[#E5DCB8] text-xs"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingLinkId(null)}
                            className="px-3 py-1 rounded-lg text-xs font-semibold text-[#1644A8] hover:bg-[#E4EAF7]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditLink(link.id)}
                            className="px-3 py-1 rounded-lg bg-[#093189] text-[#FDF7E1] text-xs font-bold flex items-center gap-1"
                          >
                            <Save size={12} />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-bold text-[#093189] hover:underline flex items-center gap-1.5 min-w-0"
                            >
                              <Link2 size={14} className="text-[#FC0500] shrink-0" />
                              <span className="truncate">{link.title}</span>
                            </a>
                            <span className="text-[10px] font-mono text-[#4B72C9] shrink-0">
                              {formatShortDate(link.createdAt)}
                            </span>
                          </div>

                          <div className="text-[11px] font-mono text-[#4B72C9] truncate">
                            {getHostname(link.url)} — {link.url}
                          </div>

                          {link.notes && (
                            <p className="text-xs text-[#04153B]/80">{link.notes}</p>
                          )}

                          <div className="flex items-center gap-1.5 flex-wrap pt-1">
                            <span className="px-2 py-0.5 rounded-full bg-[#E4EAF7] text-[#093189] text-[10px] font-bold">
                              {link.brand ? link.brand.name : 'General'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#FDF7E1] border border-[#E5DCB8] text-[#1644A8] text-[10px] font-semibold">
                              {link.category}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F4F1E2]">
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#093189] hover:text-[#FC0500] transition"
                          >
                            <ExternalLink size={12} />
                            <span>Open</span>
                          </a>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopy(link.url, `link-${link.id}`)}
                              className="p-1.5 rounded-lg text-[#1644A8] hover:bg-[#E4EAF7] transition"
                              title="Copy link"
                            >
                              {copiedId === `link-${link.id}` ? (
                                <Check size={13} className="text-emerald-600" />
                              ) : (
                                <Copy size={13} />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditLink(link)}
                              className="p-1.5 rounded-lg text-[#1644A8] hover:bg-[#E4EAF7] transition"
                              title="Edit link"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLink(link.id)}
                              className="p-1.5 rounded-lg text-[#FC0500] hover:bg-[#FFE0DE] transition"
                              title="Delete link"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================== POSTERS & VIDEOS TAB ===================== */}
      {activeTab === 'media' && (
        <div className="space-y-5">
          {/* Brand Account Tabs */}
          <div className="flex items-center gap-2 flex-wrap">
            {brands.map((brand) => {
              const count = assets.filter((a) => a.brandId === brand.id).length;
              const isSelected = brand.id === selectedBrandId;
              return (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => setSelectedBrandId(brand.id)}
                  className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold border flex items-center gap-2 transition ${
                    isSelected
                      ? 'bg-[#093189] text-[#FDF7E1] border-[#093189] shadow-sm'
                      : 'bg-white text-[#093189] border-[#E5DCB8] hover:border-[#093189]/40'
                  }`}
                >
                  <span>{brand.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                      isSelected ? 'bg-white/20 text-[#FDF7E1]' : 'bg-[#E4EAF7] text-[#093189]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedBrand && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  uploadFilesToBrand(e.dataTransfer.files);
                }
              }}
              className={`bg-white rounded-3xl border-2 transition p-5 sm:p-6 shadow-xs space-y-5 ${
                isDragging ? 'border-[#FC0500] bg-[#FFF2F1]/40' : 'border-[#E5DCB8]'
              }`}
            >
              {/* Brand Doc Header + Upload Controls */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#F4F1E2]">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-dusken font-bold text-[#093189]">
                      {selectedBrand.name} —{' '}
                      {mediaDocTab === 'IMAGE'
                        ? 'Images Doc'
                        : mediaDocTab === 'VIDEO'
                        ? 'Videos Doc'
                        : 'Files & ZIPs Doc'}
                    </h2>
                  </div>
                  <p className="text-xs text-[#4B72C9] mt-0.5">
                    Every poster or video marked <strong>Approved</strong> or{' '}
                    <strong>Posted</strong> on {selectedBrand.name}&apos;s calendar auto-saves
                    into the right doc here.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSyncApproved}
                    disabled={syncing}
                    className="px-3.5 py-2 rounded-xl bg-[#FDF7E1] hover:bg-[#F6ECC8] border border-[#093189]/30 text-[#093189] text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
                    <span>{syncing ? 'Syncing...' : 'Sync approved'}</span>
                  </button>

                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="Optional poster title..."
                    className="px-3 py-2 rounded-xl bg-[#FDF7E1]/60 border border-[#C5D3F0] text-xs text-[#04153B] w-44 focus:outline-none focus:ring-2 focus:ring-[#093189]"
                  />

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        uploadFilesToBrand(e.target.files);
                      }
                    }}
                  />

                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-[#093189] hover:bg-[#06215E] disabled:opacity-60 text-[#FDF7E1] text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                  >
                    <Upload size={14} />
                    <span>{isUploading ? 'Uploading...' : 'Upload Posters / Videos'}</span>
                  </button>
                </div>
              </div>

              {/* Category Doc Switcher + Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-2xl bg-[#FDF7E1] border border-[#E5DCB8] gap-1">
                  <button
                    type="button"
                    onClick={() => setMediaDocTab('IMAGE')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      mediaDocTab === 'IMAGE'
                        ? 'bg-[#093189] text-[#FDF7E1] shadow-2xs'
                        : 'text-[#093189] hover:bg-white'
                    }`}
                  >
                    <ImageIcon size={13} />
                    <span>Images</span>
                    <span className="font-mono text-[10px] opacity-80">({brandImageCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaDocTab('VIDEO')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      mediaDocTab === 'VIDEO'
                        ? 'bg-[#093189] text-[#FDF7E1] shadow-2xs'
                        : 'text-[#093189] hover:bg-white'
                    }`}
                  >
                    <Film size={13} />
                    <span>Videos</span>
                    <span className="font-mono text-[10px] opacity-80">({brandVideoCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaDocTab('OTHER')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      mediaDocTab === 'OTHER'
                        ? 'bg-[#093189] text-[#FDF7E1] shadow-2xs'
                        : 'text-[#093189] hover:bg-white'
                    }`}
                  >
                    <FileArchive size={13} />
                    <span>Files &amp; ZIPs</span>
                    <span className="font-mono text-[10px] opacity-80">({brandOtherCount})</span>
                  </button>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4B72C9]"
                  />
                  <input
                    type="text"
                    value={mediaSearch}
                    onChange={(e) => setMediaSearch(e.target.value)}
                    placeholder={`Search ${selectedBrand.name} files...`}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#FDF7E1]/60 border border-[#E5DCB8] text-xs text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                  />
                </div>
              </div>

              {/* Assets Grid */}
              {visibleAssets.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[#C5D3F0] bg-[#FDF7E1]/40 py-14 px-6 text-center space-y-2">
                  {mediaDocTab === 'IMAGE' ? (
                    <ImageIcon size={32} className="mx-auto text-[#8DA9E3]" />
                  ) : mediaDocTab === 'VIDEO' ? (
                    <Film size={32} className="mx-auto text-[#8DA9E3]" />
                  ) : (
                    <FileArchive size={32} className="mx-auto text-[#8DA9E3]" />
                  )}
                  <div className="text-sm font-bold text-[#093189]">
                    No{' '}
                    {mediaDocTab === 'IMAGE'
                      ? 'images'
                      : mediaDocTab === 'VIDEO'
                      ? 'videos'
                      : 'files'}{' '}
                    saved in {selectedBrand.name}&apos;s doc yet
                  </div>
                  <p className="text-xs text-[#4B72C9] max-w-md mx-auto">
                    Drag &amp; drop files here, click <strong>Upload Posters / Videos</strong>, or
                    mark a calendar post as <strong>Approved</strong> to save it here automatically.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleAssets.map((asset) => {
                    const isEditing = editingAssetId === asset.id;
                    return (
                      <div
                        key={asset.id}
                        className="rounded-2xl border border-[#E5DCB8] bg-[#FAF5E4]/50 overflow-hidden flex flex-col justify-between group hover:border-[#093189]/40 transition shadow-2xs"
                      >
                        {/* Preview Area */}
                        <div className="bg-[#04153B]/5 aspect-[4/3] relative overflow-hidden flex items-center justify-center">
                          {asset.category === 'IMAGE' ? (
                            <img
                              src={asset.url}
                              alt={asset.title}
                              onClick={() => setLightboxAsset(asset)}
                              className="w-full h-full object-cover cursor-zoom-in group-hover:scale-[1.02] transition-transform"
                            />
                          ) : asset.category === 'VIDEO' ? (
                            <video
                              src={asset.url}
                              controls
                              preload="metadata"
                              className="w-full h-full object-contain bg-black"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-2 text-[#093189] p-4 text-center">
                              <FileArchive size={36} className="text-[#1644A8]" />
                              <span className="text-xs font-mono truncate max-w-[200px]">
                                {asset.fileName || asset.title}
                              </span>
                            </div>
                          )}

                          {/* Source Badge */}
                          <div className="absolute top-2 left-2">
                            {asset.source === 'APPROVED_POST' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-600/95 text-white text-[10px] font-bold shadow-xs">
                                <ShieldCheck size={10} />
                                <span>Approved post</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#093189]/90 text-[#FDF7E1] text-[10px] font-bold shadow-xs">
                                <Upload size={10} />
                                <span>Uploaded</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Metadata & Actions */}
                        <div className="p-3 bg-white space-y-2 flex-1 flex flex-col justify-between">
                          <div className="space-y-1">
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={editAssetTitle}
                                  onChange={(e) => setEditAssetTitle(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleRenameAsset(asset.id);
                                    if (e.key === 'Escape') setEditingAssetId(null);
                                  }}
                                  className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-[#C5D3F0] text-xs font-semibold"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRenameAsset(asset.id)}
                                  className="p-1 rounded-lg bg-[#093189] text-[#FDF7E1]"
                                >
                                  <Save size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingAssetId(null)}
                                  className="p-1 rounded-lg text-[#4B72C9] hover:bg-[#E4EAF7]"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-xs font-bold text-[#04153B] line-clamp-2 leading-snug">
                                  {asset.title}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAssetId(asset.id);
                                    setEditAssetTitle(asset.title);
                                  }}
                                  className="p-1 rounded-lg text-[#4B72C9] hover:bg-[#E4EAF7] shrink-0"
                                  title="Rename"
                                >
                                  <Edit3 size={11} />
                                </button>
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2 text-[10px] text-[#4B72C9] font-mono">
                              <span>{formatShortDate(asset.createdAt)}</span>
                              {asset.contentItemId && (
                                <Link
                                  href={`/brands/${selectedBrand.slug}/composer/${asset.contentItemId}`}
                                  className="text-[#093189] font-sans font-bold hover:underline flex items-center gap-0.5"
                                >
                                  <span>Open post</span>
                                  <ExternalLink size={9} />
                                </Link>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#F4F1E2]">
                            <a
                              href={getDownloadUrl(asset.url)}
                              download
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDF7E1] hover:bg-[#F6ECC8] border border-[#E5DCB8] text-[#093189] text-[11px] font-bold transition"
                            >
                              <Download size={12} />
                              <span>Download</span>
                            </a>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopy(asset.url, `asset-${asset.id}`)}
                                className="p-1.5 rounded-lg text-[#1644A8] hover:bg-[#E4EAF7] transition"
                                title="Copy file URL"
                              >
                                {copiedId === `asset-${asset.id}` ? (
                                  <Check size={12} className="text-emerald-600" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAsset(asset.id)}
                                className="p-1.5 rounded-lg text-[#FC0500] hover:bg-[#FFE0DE] transition"
                                title="Delete from Storage"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Lightbox Modal for Images */}
      {lightboxAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxAsset(null)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#E5DCB8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#F4F1E2]">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#093189] truncate">
                  {lightboxAsset.title}
                </div>
                <div className="text-[11px] text-[#4B72C9] font-mono">
                  {lightboxAsset.brand?.name} • {formatShortDate(lightboxAsset.createdAt)}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={getDownloadUrl(lightboxAsset.url)}
                  download
                  className="px-3 py-1.5 rounded-xl bg-[#093189] text-[#FDF7E1] text-xs font-bold flex items-center gap-1.5"
                >
                  <Download size={13} />
                  <span>Full quality</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxAsset(null)}
                  className="p-1.5 rounded-xl text-[#093189] hover:bg-[#E4EAF7]"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="bg-[#04153B] flex items-center justify-center max-h-[75vh]">
              <img
                src={lightboxAsset.url}
                alt={lightboxAsset.title}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StoragePage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-[#093189] font-medium">
          Loading Storage...
        </div>
      }
    >
      <StoragePageInner />
    </Suspense>
  );
}
