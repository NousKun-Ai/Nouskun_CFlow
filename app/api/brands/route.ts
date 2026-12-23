import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureSeeded } from '@/lib/seed';

export async function GET() {
  try {
    await ensureSeeded();
    const brands = await prisma.brand.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        _count: {
          select: { contentItems: true, pendingActions: true },
        },
      },
    });
    return NextResponse.json({ brands });
  } catch (error: any) {
    console.error('Error fetching brands:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, handle = '', notionUrl = '', brandLanguage = '' } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Brand name is required' }, { status: 400 });
    }

    const trimmedName = name.trim();
    // Generate clean slug
    let slug = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!slug) {
      slug = `brand-${Date.now()}`;
    }

    // Check slug collision
    const existing = await prisma.brand.findUnique({ where: { slug } });
    if (existing) {
      slug = `${slug}-${Math.floor(Math.random() * 1000)}`;
    }

    const brand = await prisma.brand.create({
      data: {
        name: trimmedName,
        slug,
        handle: handle.trim(),
        notionUrl: notionUrl.trim(),
        brandLanguage: typeof brandLanguage === 'string' ? brandLanguage.trim() : '',
        instagramConnected: false,
      },
    });

    return NextResponse.json({ brand }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating brand:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
