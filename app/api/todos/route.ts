import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTodayIST } from '@/lib/ist-date';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date') || getTodayIST();

    const todos = await prisma.todoItem.findMany({
      where: { date },
      orderBy: [{ completed: 'asc' }, { order: 'asc' }, { createdAt: 'asc' }],
    });

    return NextResponse.json({ todos, date });
  } catch (error: any) {
    console.error('Error fetching todos:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, date = getTodayIST(), isPriority = false } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    // Check priorities limit if isPriority is true
    if (isPriority) {
      const priorityCount =
        (await prisma.todoItem.count({ where: { isPriority: true, completed: false } })) +
        (await prisma.pendingAction.count({ where: { isPriority: true, completed: false } }));
      if (priorityCount >= 3) {
        return NextResponse.json(
          { error: 'Maximum of 3 priorities can be pinned at a time' },
          { status: 400 }
        );
      }
    }

    // Get max order for this date
    const lastItem = await prisma.todoItem.findFirst({
      where: { date },
      orderBy: { order: 'desc' },
    });
    const order = (lastItem?.order ?? 0) + 1;

    const todo = await prisma.todoItem.create({
      data: {
        title: title.trim(),
        date,
        completed: false,
        isPriority: Boolean(isPriority),
        order,
      },
    });

    return NextResponse.json({ todo }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating todo:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
