import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const brand = await prisma.brand.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
      include: {
        contentItems: {
          orderBy: { plannedDate: 'asc' },
        },
      },
    });

    if (!brand) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }

    return NextResponse.json({ brand });
  } catch (error: any) {
    console.error('Error fetching brand:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      name,
      handle,
      notionUrl,
      brandLanguage,
      instagramConnected,
      instagramAccountId,
      instagramUsername,
    } = body;

    const brand = await prisma.brand.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });

    if (!brand) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }

    const updated = await prisma.brand.update({
      where: { id: brand.id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(handle !== undefined && { handle: handle.trim() }),
        ...(notionUrl !== undefined && { notionUrl: notionUrl.trim() }),
        ...(brandLanguage !== undefined && { brandLanguage: String(brandLanguage) }),
        ...(instagramConnected !== undefined && { instagramConnected: Boolean(instagramConnected) }),
        ...(instagramAccountId !== undefined && { instagramAccountId }),
        ...(instagramUsername !== undefined && { instagramUsername }),
      },
    });

    return NextResponse.json({ brand: updated });
  } catch (error: any) {
    console.error('Error updating brand:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const brand = await prisma.brand.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });

    if (!brand) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }

    await prisma.brand.delete({ where: { id: brand.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting brand:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
