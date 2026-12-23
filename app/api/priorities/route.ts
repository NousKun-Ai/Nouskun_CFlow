import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const pinnedTodos = await prisma.todoItem.findMany({
      where: { isPriority: true, completed: false },
      orderBy: { updatedAt: 'desc' },
      take: 3,
    });

    const pinnedActions = await prisma.pendingAction.findMany({
      where: { isPriority: true, completed: false },
      include: {
        brand: {
          select: { id: true, name: true, slug: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 3,
    });

    // Combine and sort by priority, capped at 3
    const priorities = [
      ...pinnedTodos.map((t) => ({
        id: t.id,
        sourceType: 'TODO' as const,
        title: t.title,
        completed: t.completed,
        date: t.date,
        brand: null,
      })),
      ...pinnedActions.map((a) => ({
        id: a.id,
        sourceType: 'PENDING_ACTION' as const,
        title: a.title,
        completed: a.completed,
        date: a.dueDate,
        actionType: a.actionType,
        brand: a.brand,
      })),
    ].slice(0, 3);

    return NextResponse.json({ priorities });
  } catch (error: any) {
    console.error('Error fetching priorities:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
