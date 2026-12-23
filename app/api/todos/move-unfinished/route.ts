import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTodayIST } from '@/lib/ist-date';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fromDate = body.fromDate; // optional specific past date, or all past dates
    const toDate = body.toDate || getTodayIST();

    const whereClause: any = {
      completed: false,
      date: fromDate ? fromDate : { lt: toDate },
    };

    const unfinished = await prisma.todoItem.findMany({
      where: whereClause,
      orderBy: { order: 'asc' },
    });

    if (unfinished.length === 0) {
      return NextResponse.json({ message: 'No unfinished items found', count: 0 });
    }

    // Get current max order in toDate
    const lastItem = await prisma.todoItem.findFirst({
      where: { date: toDate },
      orderBy: { order: 'desc' },
    });
    let currentOrder = (lastItem?.order ?? 0) + 1;

    for (const item of unfinished) {
      await prisma.todoItem.update({
        where: { id: item.id },
        data: {
          date: toDate,
          order: currentOrder++,
        },
      });
    }

    return NextResponse.json({
      success: true,
      count: unfinished.length,
      movedTo: toDate,
    });
  } catch (error: any) {
    console.error('Error moving unfinished todos:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
