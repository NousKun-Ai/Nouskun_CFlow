import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  classifyAssetCategory,
  extractDisplayFileName,
  syncAllApprovedItemsToStorage,
} from '@/lib/storage-sync';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const brandId = searchParams.get('brandId');
    const brandSlug = searchParams.get('brandSlug');
    const category = searchParams.get('category');

    const where: Record<string, any> = {};

    if (brandId && brandId !== 'ALL') {
      where.brandId = brandId;
    } else if (brandSlug && brandSlug !== 'ALL') {
      const brand = await prisma.brand.findFirst({
        where: { OR: [{ slug: brandSlug }, { id: brandSlug }] },
      });
      if (brand) where.brandId = brand.id;
    }

    if (category && category !== 'ALL') {
      where.category = category.toUpperCase();
    }

    const assets = await prisma.storageAsset.findMany({
      where,
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ assets });
  } catch (error: any) {
    console.error('Error fetching storage assets:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Sync approved/posted calendar items into brand Images/Videos docs
    if (body.action === 'sync_approved') {
      const result = await syncAllApprovedItemsToStorage(body.brandId || undefined);
      return NextResponse.json({ success: true, ...result });
    }

    const { brandId, brandSlug, title, url, fileName, mimeType, category, notes } = body;

    let targetBrandId = brandId;
    if (!targetBrandId && brandSlug) {
      const brand = await prisma.brand.findFirst({
        where: { OR: [{ slug: brandSlug }, { id: brandSlug }] },
      });
      if (brand) targetBrandId = brand.id;
    }

    if (!targetBrandId) {
      return NextResponse.json({ error: 'Please select a brand account' }, { status: 400 });
    }
    if (!url || !String(url).trim()) {
      return NextResponse.json({ error: 'Asset URL is required' }, { status: 400 });
    }

    const cleanUrl = String(url).trim();
    const resolvedFileName = fileName ? String(fileName).trim() : extractDisplayFileName(cleanUrl);
    const resolvedCategory =
      category && ['IMAGE', 'VIDEO', 'OTHER'].includes(String(category).toUpperCase())
        ? String(category).toUpperCase()
        : classifyAssetCategory(resolvedFileName || cleanUrl, mimeType);

    const existing = await prisma.storageAsset.findFirst({
      where: { brandId: targetBrandId, url: cleanUrl },
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
    });
    if (existing) {
      return NextResponse.json({ asset: existing, duplicate: true }, { status: 200 });
    }

    const asset = await prisma.storageAsset.create({
      data: {
        brandId: targetBrandId,
        title: (title && String(title).trim()) || resolvedFileName,
        url: cleanUrl,
        fileName: resolvedFileName,
        category: resolvedCategory,
        source: 'UPLOAD',
        notes: notes ? String(notes).trim() : null,
      },
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating storage asset:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
