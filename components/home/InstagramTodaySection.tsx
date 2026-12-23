'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Clock,
  ExternalLink,
  Plus,
  ArrowRight,
  Sparkles,
  Layers,
  Film,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';
import { Instagram } from '@/components/icons/Instagram';
import { StatusBadge } from '@/components/StatusBadge';
import { FormatBadge } from '@/components/FormatBadge';
import { getTodayIST } from '@/lib/ist-date';

interface BrandContentGroup {
  brand: {
    id: string;
    name: string;
    slug: string;
    handle: string;
    notionUrl: string;
    instagramConnected: boolean;
  };
  items: Array<{
    id: string;
    brandId: string;
    title: string;
    format: string;
    plannedDate: string;
    plannedTime?: string | null;
    status: string;
    instagramPermalink?: string | null;
    mediaUrlsJson?: string;
  }>;
}

interface InstagramTodaySectionProps {
  refreshTrigger?: number;
}

export function InstagramTodaySection({ refreshTrigger }: InstagramTodaySectionProps) {
  const router = useRouter();
  const [brandGroups, setBrandGroups] = useState<BrandContentGroup[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadTodayContent = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/content-items?today=true');
      const data = await res.json();
      if (data.brandsWithItems) {
        setBrandGroups(data.brandsWithItems);
      }
    } catch (err) {
      console.error('Failed to load Instagram today content', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTodayContent();
  }, [refreshTrigger]);

  const handleQuickAddForBrand = async (brandSlug: string) => {
    const today = getTodayIST();
    try {
      const res = await fetch('/api/content-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandSlug,
          title: 'New Content Piece',
          format: 'REEL',
          plannedDate: today,
          plannedTime: '18:00',
          status: 'IDEA',
        }),
      });
      const data = await res.json();
      if (data.item) {
        // Open the newly created plan page
        router.push(`/brands/${brandSlug}/plan/${data.item.id}`);
      }
    } catch (err) {
      console.error('Failed to create quick plan', err);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm transition-all hover:shadow-md">
      <div className="flex items-center justify-between pb-3 mb-6 border-b border-pink-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-rose-400 flex items-center justify-center text-white shadow-xs">
            <Instagram size={17} />
          </div>
          <div>
            <h2 className="text-lg font-serif font-bold text-pink-950">Instagram Today</h2>
            <p className="text-xs text-pink-600/80">Scheduled & planned client publications for today.</p>
          </div>
        </div>
      </div>

      {brandGroups.length === 0 ? (
        <div className="py-8 text-center text-sm text-pink-400 italic">
          No brands configured. Add a brand from the sidebar to get started!
        </div>
      ) : (
        <div className="space-y-6">
          {brandGroups.map(({ brand, items }) => (
            <div
              key={brand.id}
              className="rounded-2xl border border-pink-100/90 bg-pink-50/20 p-4 sm:p-5"
            >
              {/* Subheading for Brand */}
              <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-pink-100">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
                  <Link
                    href={`/brands/${brand.slug}`}
                    className="text-base font-serif font-bold text-pink-950 hover:text-pink-700 transition flex items-center gap-1.5"
                  >
                    <span>{brand.name}</span>
                    <ArrowRight size={14} className="text-pink-400" />
                  </Link>
                  {brand.handle && (
                    <span className="text-xs font-mono text-pink-500 bg-white px-2 py-0.5 rounded-md border border-pink-200">
                      {brand.handle.startsWith('@') ? brand.handle : `@${brand.handle}`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleQuickAddForBrand(brand.slug)}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-pink-700 bg-white border border-pink-200 rounded-xl hover:bg-pink-100 transition shadow-2xs"
                  >
                    <Plus size={13} />
                    <span>Plan for today</span>
                  </button>

                  <Link
                    href={`/brands/${brand.slug}`}
                    className="text-xs font-medium text-pink-600 hover:text-pink-900 transition"
                  >
                    View calendar
                  </Link>
                </div>
              </div>

              {/* Items under Brand */}
              {items.length === 0 ? (
                <div className="py-4 px-3 text-sm text-pink-400 italic bg-white/70 rounded-xl border border-dashed border-pink-200 text-center">
                  Nothing planned today.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {items.map((item) => {
                    const isPublished = item.status === 'PUBLISHED';
                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-2xl p-4 border border-pink-100 shadow-2xs hover:shadow-xs hover:border-pink-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                      >
                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <FormatBadge format={item.format} />
                            <StatusBadge status={item.status} />
                            {item.plannedTime && (
                              <span className="flex items-center gap-1 text-xs text-pink-600 font-mono">
                                <Clock size={12} />
                                <span>{item.plannedTime} IST</span>
                              </span>
                            )}
                          </div>

                          {/* Clickable link to exact Content Plan */}
                          <Link
                            href={`/brands/${brand.slug}/plan/${item.id}`}
                            className="text-base font-semibold text-pink-950 hover:text-pink-600 transition truncate"
                          >
                            {item.title}
                          </Link>
                        </div>

                        {/* Secondary Links & Actions */}
                        <div className="flex items-center gap-2 sm:self-center shrink-0">
                          {/* Secondary link to Post Composer */}
                          <Link
                            href={`/brands/${brand.slug}/composer/${item.id}`}
                            className="btn-pink-secondary px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 shadow-2xs"
                          >
                            <span>Composer</span>
                            <ArrowRight size={12} />
                          </Link>

                          {/* View on Instagram link once published */}
                          {isPublished && (
                            <a
                              href={item.instagramPermalink || 'https://instagram.com'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-pink-700 bg-pink-100/90 hover:bg-pink-200 border border-pink-200 flex items-center gap-1 transition"
                            >
                              <span>View on Instagram</span>
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
