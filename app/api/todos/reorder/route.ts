import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { items } = body as { items: { id: string; order: number }[] };

    if (!Array.isArray(items)) {
      return NextResponse.json({ error: 'items must be an array' }, { status: 400 });
    }

    for (const item of items) {
      await prisma.todoItem.update({
        where: { id: item.id },
        data: { order: item.order },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error reordering todos:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
