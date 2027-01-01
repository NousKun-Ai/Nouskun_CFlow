'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  ExternalLink,
  Settings,
  Plus,
  Sparkles,
  Calendar,
  X,
  Menu,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  LogOut,
  FolderArchive,
  ClipboardList,
} from 'lucide-react';
import { Instagram } from '@/components/icons/Instagram';
import { AddBrandModal } from './AddBrandModal';

export interface BrandItem {
  id: string;
  name: string;
  slug: string;
  handle: string;
  notionUrl: string;
  instagramConnected: boolean;
}

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  brands?: BrandItem[];
  onBrandAdded?: (brand: BrandItem) => void;
  onSignOut?: () => void;
}

export function Sidebar({
  mobileOpen = false,
  onMobileClose,
  brands: propBrands,
  onBrandAdded: propOnBrandAdded,
  onSignOut,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [brands, setBrands] = useState<BrandItem[]>(propBrands || []);
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeUser, setActiveUser] = useState<{
    name: string;
    email: string;
    role: 'TEAM' | 'CLIENT';
    brandSlugs: string[];
  } | null>(null);

  useEffect(() => {
    fetch('/api/auth')
      .then((r) => r.json())
      .then((d) => {
        if (d.authenticated && d.user) setActiveUser(d.user);
      })
      .catch(() => {});
  }, []);

  // Fetch brands if not supplied or update
  useEffect(() => {
    if (propBrands && propBrands.length > 0) {
      setBrands(propBrands);
      return;
    }
    const loadBrands = async () => {
      try {
        const res = await fetch('/api/brands');
        const data = await res.json();
        if (data.brands) {
          setBrands(data.brands);
        }
      } catch (err) {
        console.error('Failed to load brands in sidebar', err);
      }
    };
    loadBrands();
  }, [propBrands]);

  const handleBrandCreated = (newBrand: BrandItem) => {
    setBrands((prev) => [...prev, newBrand]);
    if (propOnBrandAdded) {
      propOnBrandAdded(newBrand);
    }
    // Navigate to the new brand calendar
    router.push(`/brands/${newBrand.slug}`);
  };

  const handleNotionClick = (e: React.MouseEvent, brand: BrandItem) => {
    if (!brand.notionUrl || !brand.notionUrl.trim()) {
      // If a link has not been set, shortcut takes directly to brand's Notion setting
      e.preventDefault();
      router.push(`/settings?focus=notion&brand=${brand.slug}`);
    } else {
      // Open saved link in new tab
      // Native <a> with target="_blank" handles this
    }
  };

  const isHomeActive = pathname === '/';
  const isWorkspaceActive = pathname.startsWith('/workspace');
  const isStorageActive = pathname.startsWith('/storage');
  const isSettingsActive = pathname.startsWith('/settings');

  const sidebarContent = (
    <aside className="w-64 h-full bg-[#093189] text-[#FDF7E1] border-r border-[#06215E] flex flex-col justify-between select-none">
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        {/* Workspace Brand Header with NousKūn Square Logo */}
        <div className="flex items-center justify-between pb-3.5 border-b border-white/15">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/brand/nouskun-mark.jpg"
              alt="NousKūn Brandlabs"
              className="w-10 h-10 rounded-xl object-cover shadow-md border border-[#FDF7E1]/30 group-hover:scale-105 transition-transform shrink-0"
            />
            <div>
              <div className="text-sm font-anton tracking-wide uppercase text-[#FDF7E1] leading-none">
                NousKūn
              </div>
              <div className="text-[10px] text-[#FC0500] bg-[#FDF7E1] px-1.5 py-0.5 rounded font-anton tracking-widest uppercase mt-1 inline-block leading-none">
                Brandlabs
              </div>
            </div>
          </Link>
          {onMobileClose && (
            <button
              onClick={onMobileClose}
              className="lg:hidden p-1.5 rounded-lg text-[#FDF7E1]/80 hover:bg-white/10 transition"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* 1. Home & Personal Desk Section */}
        <div className="space-y-1">
          <Link
            href="/"
            onClick={onMobileClose}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all ${
              isHomeActive
                ? 'bg-[#FDF7E1] text-[#093189] shadow-md'
                : 'text-[#FDF7E1]/90 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Home size={18} className={isHomeActive ? 'text-[#FC0500]' : 'text-[#FDF7E1]/80'} />
            <span>Home</span>
          </Link>

          {(!activeUser || activeUser.role === 'TEAM') && (
            <Link
              href="/workspace"
              onClick={onMobileClose}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                isWorkspaceActive
                  ? 'bg-[#FDF7E1] text-[#093189] shadow-md'
                  : 'text-[#FDF7E1]/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <ClipboardList
                size={18}
                className={isWorkspaceActive ? 'text-[#FC0500]' : 'text-[#FDF7E1]/80'}
              />
              <span>My Desk</span>
            </Link>
          )}
        </div>

        {/* 2. Instagram Section */}
        <div className="space-y-1">
          <div className="px-3 text-[11px] font-anton uppercase tracking-widest text-[#FDF7E1]/65 flex items-center gap-1.5 mb-2">
            <Instagram size={13} className="text-[#FC0500]" />
            <span>Instagram</span>
          </div>

          <div className="space-y-0.5">
            {brands
              .filter(
                (b) =>
                  !activeUser ||
                  activeUser.role === 'TEAM' ||
                  activeUser.brandSlugs.includes(b.slug)
              )
              .map((brand) => {
              const isBrandActive = pathname === `/brands/${brand.slug}` || pathname.startsWith(`/brands/${brand.slug}/`);
              return (
                <Link
                  key={brand.id}
                  href={`/brands/${brand.slug}`}
                  onClick={onMobileClose}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-all group ${
                    isBrandActive
                      ? 'bg-[#FDF7E1] text-[#093189] font-bold shadow-sm'
                      : 'text-[#FDF7E1]/90 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isBrandActive ? 'bg-[#FC0500] ring-2 ring-[#FC0500]/30' : 'bg-[#FDF7E1]/40 group-hover:bg-[#FC0500]'
                      }`}
                    />
                    <span className="truncate">{brand.name}</span>
                  </div>
                  {brand.handle && (
                    <span className={`text-[10px] font-mono ${isBrandActive ? 'text-[#093189]/70' : 'text-[#FDF7E1]/60'}`}>
                      {brand.handle.startsWith('@') ? brand.handle : `@${brand.handle}`}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* + Add brand (Team only) */}
            {(!activeUser || activeUser.role === 'TEAM') && (
              <button
                onClick={() => {
                  setShowAddModal(true);
                  if (onMobileClose) onMobileClose();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-[#FDF7E1]/85 hover:bg-white/10 hover:text-white transition-all text-left mt-1"
              >
                <div className="w-5 h-5 rounded-lg border border-dashed border-[#FDF7E1]/50 flex items-center justify-center text-[#FDF7E1]">
                  <Plus size={12} />
                </div>
                <span className="font-medium">+ Add brand</span>
              </button>
            )}
          </div>
        </div>

        {/* 3. Notion Section */}
        <div className="space-y-1">
          <div className="px-3 text-[11px] font-anton uppercase tracking-widest text-[#FDF7E1]/65 flex items-center gap-1.5 mb-2">
            <span className="font-mono text-xs text-[#FC0500]">N</span>
            <span>Notion</span>
          </div>

          <div className="space-y-0.5">
            {brands.map((brand) => (
              <a
                key={`notion-${brand.id}`}
                href={brand.notionUrl || '#'}
                target={brand.notionUrl ? '_blank' : undefined}
                rel="noopener noreferrer"
                onClick={(e) => handleNotionClick(e, brand)}
                title={brand.notionUrl ? `Open Notion for ${brand.name}` : `Set Notion URL for ${brand.name}`}
                className="flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-[#FDF7E1]/85 hover:bg-white/10 hover:text-white transition-all group"
              >
                <span className="truncate">{brand.name}</span>
                <span className="flex items-center gap-1 text-[#FDF7E1]/50 group-hover:text-[#FDF7E1]">
                  {!brand.notionUrl && (
                    <span className="text-[10px] text-[#FDF7E1]/50 italic">set link</span>
                  )}
                  <ExternalLink size={13} />
                </span>
              </a>
            ))}
          </div>
        </div>

        {/* 4. Storage Section (Team only) */}
        {(!activeUser || activeUser.role === 'TEAM') && (
          <div className="space-y-1">
            <Link
              href="/storage"
              onClick={onMobileClose}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                isStorageActive
                  ? 'bg-[#FDF7E1] text-[#093189] shadow-md'
                  : 'text-[#FDF7E1]/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <FolderArchive
                size={18}
                className={isStorageActive ? 'text-[#FC0500]' : 'text-[#FDF7E1]/80'}
              />
              <span>Storage</span>
            </Link>

            <Link
              href="/settings"
              onClick={onMobileClose}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                isSettingsActive
                  ? 'bg-[#FDF7E1] text-[#093189] shadow-md'
                  : 'text-[#FDF7E1]/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Settings size={18} className={isSettingsActive ? 'text-[#FC0500]' : 'text-[#FDF7E1]/80'} />
              <span>Settings</span>
            </Link>
          </div>
        )}
      </div>

      {/* Footer / Account Badge with Mascot Face */}
      <div className="p-4 border-t border-white/15 bg-[#06215E]/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#FDF7E1] flex items-center justify-center shadow-sm shrink-0 overflow-hidden border border-white/40">
            <img
              src="/brand/nouskun-mascot.png"
              alt="NousKūn mascot"
              className="w-8 h-8 object-contain"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-[#FDF7E1] truncate">
              {activeUser?.name || 'Ashwitha Reddy'}
            </div>
            <div className="text-[10px] text-[#FDF7E1]/70 truncate flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="truncate">
                {activeUser?.email || 'ashwitha@nouskun.com'}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={async () => {
            if (typeof window !== 'undefined') {
              window.sessionStorage.setItem('nk_signed_out', '1');
            }
            await fetch('/api/auth', { method: 'DELETE' });
            if (onSignOut) onSignOut();
            else window.location.reload();
          }}
          title="Sign out / switch account"
          className="p-1.5 rounded-lg text-[#FDF7E1]/70 hover:text-white hover:bg-white/10 transition shrink-0 ml-1"
        >
          <LogOut size={14} />
        </button>
      </div>

      <AddBrandModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onBrandAdded={handleBrandCreated}
      />
    </aside>
  );

  return (
    <>
      {/* Desktop Persistent Fixed Sidebar */}
      <div className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64">
        {sidebarContent}
      </div>

      {/* Mobile Drawer Backdrop and Sidebar */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-pink-950/40 backdrop-blur-xs transition-opacity"
            onClick={onMobileClose}
          />
          <div className="relative z-10 w-72 max-w-[80vw] h-full shadow-2xl animate-slideRight">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
