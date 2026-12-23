import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      title,
      actionType,
      dueDate,
      dueTime,
      brandId,
      notes,
      link,
      completed,
      isPriority,
    } = body;

    const existing = await prisma.pendingAction.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Action not found' }, { status: 404 });
    }

    if (isPriority === true && !existing.isPriority) {
      const priorityCount =
        (await prisma.todoItem.count({ where: { isPriority: true, completed: false } })) +
        (await prisma.pendingAction.count({ where: { isPriority: true, completed: false, NOT: { id } } }));
      if (priorityCount >= 3) {
        return NextResponse.json(
          { error: 'Maximum of 3 priorities can be pinned across to-dos and pending actions' },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.pendingAction.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(actionType !== undefined && { actionType }),
        ...(dueDate !== undefined && { dueDate }),
        ...(dueTime !== undefined && { dueTime }),
        ...(brandId !== undefined && { brandId: brandId || null }),
        ...(notes !== undefined && { notes: notes ? notes.trim() : null }),
        ...(link !== undefined && { link: link ? link.trim() : null }),
        ...(completed !== undefined && {
          completed: Boolean(completed),
          completedAt: completed ? new Date() : null,
        }),
        ...(isPriority !== undefined && { isPriority: Boolean(isPriority) }),
      },
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
    });

    return NextResponse.json({ action: updated });
  } catch (error: any) {
    console.error('Error updating pending action:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.pendingAction.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting pending action:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
