import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const data: Record<string, any> = {};
    if (body.title !== undefined) {
      const t = String(body.title).trim();
      if (!t) return NextResponse.json({ error: 'Title cannot be empty' }, { status: 400 });
      data.title = t;
    }
    if (body.url !== undefined) {
      const u = normalizeUrl(String(body.url));
      if (!u) return NextResponse.json({ error: 'URL cannot be empty' }, { status: 400 });
      data.url = u;
    }
    if (body.category !== undefined) {
      data.category = String(body.category || 'General').trim() || 'General';
    }
    if (body.brandId !== undefined) {
      data.brandId =
        body.brandId && body.brandId !== 'GENERAL' && body.brandId !== 'ALL'
          ? String(body.brandId)
          : null;
    }
    if (body.notes !== undefined) {
      data.notes = body.notes ? String(body.notes).trim() : null;
    }

    const link = await prisma.storageLink.update({
      where: { id },
      data,
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
    });

    return NextResponse.json({ link });
  } catch (error: any) {
    console.error('Error updating storage link:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.storageLink.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting storage link:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
