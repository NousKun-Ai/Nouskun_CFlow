import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { title, completed, isPriority, order, date } = body;

    const existing = await prisma.todoItem.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Todo not found' }, { status: 404 });
    }

    if (isPriority === true && !existing.isPriority) {
      const priorityCount =
        (await prisma.todoItem.count({ where: { isPriority: true, completed: false, NOT: { id } } })) +
        (await prisma.pendingAction.count({ where: { isPriority: true, completed: false } }));
      if (priorityCount >= 3) {
        return NextResponse.json(
          { error: 'Maximum of 3 priorities can be pinned across to-dos and pending actions' },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.todoItem.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(completed !== undefined && {
          completed: Boolean(completed),
          completedAt: completed ? new Date() : null,
        }),
        ...(isPriority !== undefined && { isPriority: Boolean(isPriority) }),
        ...(order !== undefined && { order: Number(order) }),
        ...(date !== undefined && { date }),
      },
    });

    return NextResponse.json({ todo: updated });
  } catch (error: any) {
    console.error('Error updating todo:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.todoItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting todo:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
