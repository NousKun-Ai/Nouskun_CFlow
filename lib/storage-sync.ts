import path from 'path';
import { prisma } from '@/lib/prisma';

export type AssetCategory = 'IMAGE' | 'VIDEO' | 'OTHER';

const VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.mov',
  '.webm',
  '.m4v',
  '.avi',
  '.mkv',
  '.ogv',
]);

const IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.heic',
  '.heif',
  '.svg',
  '.avif',
  '.bmp',
]);

export function classifyAssetCategory(urlOrName: string, mimeType?: string): AssetCategory {
  if (mimeType) {
    const lowerMime = mimeType.toLowerCase();
    if (lowerMime.startsWith('video/')) return 'VIDEO';
    if (lowerMime.startsWith('image/')) return 'IMAGE';
  }

  let cleanPath = urlOrName || '';
  try {
    if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
      cleanPath = new URL(cleanPath).pathname;
    } else {
      cleanPath = cleanPath.split('?')[0].split('#')[0];
    }
  } catch {
    cleanPath = cleanPath.split('?')[0].split('#')[0];
  }

  const ext = path.extname(cleanPath).toLowerCase();
  if (VIDEO_EXTENSIONS.has(ext)) return 'VIDEO';
  if (IMAGE_EXTENSIONS.has(ext)) return 'IMAGE';
  return 'OTHER';
}

export function extractDisplayFileName(urlOrName: string): string {
  try {
    const pathname =
      urlOrName.startsWith('http://') || urlOrName.startsWith('https://')
        ? new URL(urlOrName).pathname
        : urlOrName.split('?')[0];
    const base = decodeURIComponent(path.basename(pathname));
    return base.replace(/^\d{10,}-/, '') || base || 'Saved Asset';
  } catch {
    return 'Saved Asset';
  }
}

export function isApprovalStatus(status?: string | null, changeStatus?: string | null): boolean {
  const s = (status || '').toUpperCase();
  const cs = (changeStatus || '').toUpperCase();
  return (
    s === 'APPROVED' ||
    s === 'PUBLISHED' ||
    cs === 'APPROVED' ||
    cs === 'POSTED'
  );
}

function parseUrlList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => {
        if (typeof entry === 'string') return entry.trim();
        if (entry && typeof entry === 'object' && typeof entry.url === 'string') {
          return entry.url.trim();
        }
        return '';
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function syncApprovedItemToStorage(contentItemId: string): Promise<{
  savedCount: number;
  skippedCount: number;
  categories: { IMAGE: number; VIDEO: number; OTHER: number };
}> {
  const item = await prisma.contentItem.findUnique({
    where: { id: contentItemId },
    select: {
      id: true,
      brandId: true,
      title: true,
      plannedDate: true,
      mediaUrlsJson: true,
      galleryUrlsJson: true,
      status: true,
      changeStatus: true,
    },
  });

  if (!item) {
    return { savedCount: 0, skippedCount: 0, categories: { IMAGE: 0, VIDEO: 0, OTHER: 0 } };
  }

  // Prefer final post media; fall back to plan gallery assets if post media is empty
  const mediaUrls = parseUrlList(item.mediaUrlsJson);
  const galleryUrls = parseUrlList(item.galleryUrlsJson);
  const sourceUrls = mediaUrls.length > 0 ? mediaUrls : galleryUrls;

  if (sourceUrls.length === 0) {
    return { savedCount: 0, skippedCount: 0, categories: { IMAGE: 0, VIDEO: 0, OTHER: 0 } };
  }

  // Deduplicate within the same request
  const uniqueUrls = Array.from(new Set(sourceUrls));

  // Fetch existing storage entries for this brand + URLs to avoid duplicates
  const existing = await prisma.storageAsset.findMany({
    where: {
      brandId: item.brandId,
      url: { in: uniqueUrls },
    },
    select: { url: true },
  });
  const existingSet = new Set(existing.map((e) => e.url));

  const now = new Date();
  let savedCount = 0;
  let skippedCount = 0;
  const categories = { IMAGE: 0, VIDEO: 0, OTHER: 0 };

  for (let i = 0; i < uniqueUrls.length; i++) {
    const url = uniqueUrls[i];
    if (existingSet.has(url)) {
      skippedCount++;
      continue;
    }

    const category = classifyAssetCategory(url);
    const fileName = extractDisplayFileName(url);
    const baseTitle = item.title?.trim() || fileName;
    const assetTitle = uniqueUrls.length > 1 ? `${baseTitle} (${i + 1})` : baseTitle;

    await prisma.storageAsset.create({
      data: {
        brandId: item.brandId,
        contentItemId: item.id,
        title: assetTitle,
        url,
        fileName,
        category,
        source: 'APPROVED_POST',
        approvedAt: now,
        notes: item.plannedDate ? `Auto-saved from ${item.plannedDate} post` : 'Auto-saved on approval',
      },
    });

    savedCount++;
    categories[category]++;
  }

  return { savedCount, skippedCount, categories };
}

export async function syncAllApprovedItemsToStorage(brandId?: string): Promise<{
  savedCount: number;
  skippedCount: number;
  scannedItems: number;
}> {
  const items = await prisma.contentItem.findMany({
    where: {
      ...(brandId ? { brandId } : {}),
      OR: [
        { status: { in: ['APPROVED', 'PUBLISHED'] } },
        { changeStatus: { in: ['APPROVED', 'POSTED'] } },
      ],
    },
    select: { id: true },
  });

  let savedCount = 0;
  let skippedCount = 0;

  for (const item of items) {
    const res = await syncApprovedItemToStorage(item.id);
    savedCount += res.savedCount;
    skippedCount += res.skippedCount;
  }

  return { savedCount, skippedCount, scannedItems: items.length };
}
