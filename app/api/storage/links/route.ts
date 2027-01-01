import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const brandId = searchParams.get('brandId');
    const brandSlug = searchParams.get('brandSlug');
    const category = searchParams.get('category');

    const where: Record<string, any> = {};

    if (brandId && brandId !== 'ALL') {
      if (brandId === 'GENERAL') {
        where.brandId = null;
      } else {
        where.brandId = brandId;
      }
    } else if (brandSlug && brandSlug !== 'ALL') {
      if (brandSlug === 'GENERAL') {
        where.brandId = null;
      } else {
        const brand = await prisma.brand.findFirst({
          where: { OR: [{ slug: brandSlug }, { id: brandSlug }] },
        });
        if (brand) where.brandId = brand.id;
      }
    }

    if (category && category !== 'ALL') {
      where.category = category;
    }

    const links = await prisma.storageLink.findMany({
      where,
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ links });
  } catch (error: any) {
    console.error('Error fetching storage links:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, url, category = 'General', brandId, notes } = body;

    if (!title || !String(title).trim()) {
      return NextResponse.json({ error: 'Link title is required' }, { status: 400 });
    }
    const normalizedUrl = normalizeUrl(String(url || ''));
    if (!normalizedUrl) {
      return NextResponse.json({ error: 'Link URL is required' }, { status: 400 });
    }

    const cleanBrandId =
      brandId && brandId !== 'GENERAL' && brandId !== 'ALL' ? String(brandId) : null;

    const link = await prisma.storageLink.create({
      data: {
        title: String(title).trim(),
        url: normalizedUrl,
        category: String(category || 'General').trim() || 'General',
        brandId: cleanBrandId,
        notes: notes ? String(notes).trim() : null,
      },
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
    });

    return NextResponse.json({ link }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating storage link:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
