import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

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
    if (body.category !== undefined && ['IMAGE', 'VIDEO', 'OTHER'].includes(String(body.category).toUpperCase())) {
      data.category = String(body.category).toUpperCase();
    }
    if (body.notes !== undefined) {
      data.notes = body.notes ? String(body.notes).trim() : null;
    }
    if (body.brandId !== undefined && body.brandId) {
      data.brandId = String(body.brandId);
    }

    const asset = await prisma.storageAsset.update({
      where: { id },
      data,
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
    });

    return NextResponse.json({ asset });
  } catch (error: any) {
    console.error('Error updating storage asset:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.storageAsset.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting storage asset:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
