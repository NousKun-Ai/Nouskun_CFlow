import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTodayIST } from '@/lib/ist-date';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const filter = searchParams.get('filter') || 'active'; // 'active' (due today or overdue and not completed), 'all', 'today'
    const today = getTodayIST();

    let whereClause: any = {};
    if (filter === 'active') {
      whereClause = {
        completed: false,
        dueDate: { lte: today },
      };
    } else if (filter === 'today') {
      whereClause = {
        dueDate: today,
      };
    }

    const actions = await prisma.pendingAction.findMany({
      where: whereClause,
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
      orderBy: [{ completed: 'asc' }, { dueDate: 'asc' }, { dueTime: 'asc' }],
    });

    return NextResponse.json({ actions, today });
  } catch (error: any) {
    console.error('Error fetching pending actions:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      title,
      actionType = 'Follow-up',
      dueDate = getTodayIST(),
      dueTime,
      brandId,
      notes,
      link,
      isPriority = false,
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    if (isPriority) {
      const priorityCount =
        (await prisma.todoItem.count({ where: { isPriority: true, completed: false } })) +
        (await prisma.pendingAction.count({ where: { isPriority: true, completed: false } }));
      if (priorityCount >= 3) {
        return NextResponse.json(
          { error: 'Maximum of 3 priorities can be pinned across to-dos and pending actions' },
          { status: 400 }
        );
      }
    }

    const action = await prisma.pendingAction.create({
      data: {
        title: title.trim(),
        actionType,
        dueDate,
        dueTime: dueTime || null,
        brandId: brandId || null,
        notes: notes ? notes.trim() : null,
        link: link ? link.trim() : null,
        isPriority: Boolean(isPriority),
        completed: false,
      },
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
    });

    return NextResponse.json({ action }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating pending action:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
