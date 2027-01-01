import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const VALID_PRIORITIES = new Set(['HIGH', 'MEDIUM', 'LOW']);
const VALID_STATUSES = new Set(['RUNNING', 'DONE']);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status')?.toUpperCase();

    const where: Record<string, any> = {};
    if (statusParam && VALID_STATUSES.has(statusParam)) {
      where.status = statusParam;
    }

    const projects = await prisma.projectDeadline.findMany({
      where,
      orderBy: [{ status: 'desc' }, { deadline: 'asc' }, { createdAt: 'asc' }],
    });

    // Ensure RUNNING always comes first, sorted by nearest deadline, then HIGH -> MEDIUM -> LOW
    const priorityRank: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    projects.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'RUNNING' ? -1 : 1;
      if (a.deadline !== b.deadline) return a.deadline.localeCompare(b.deadline);
      return (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
    });

    return NextResponse.json({ projects });
  } catch (error: any) {
    console.error('Error fetching projects:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const deadline = String(body.deadline || '').trim();
    const deadlineTime = body.deadlineTime ? String(body.deadlineTime).trim() : null;
    const rawPriority = String(body.priority || 'MEDIUM').toUpperCase();
    const priority = VALID_PRIORITIES.has(rawPriority) ? rawPriority : 'MEDIUM';
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!name) {
      return NextResponse.json({ error: 'Project name is required' }, { status: 400 });
    }
    if (!deadline || !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      return NextResponse.json({ error: 'Valid deadline date (YYYY-MM-DD) is required' }, { status: 400 });
    }

    const project = await prisma.projectDeadline.create({
      data: {
        name,
        deadline,
        deadlineTime,
        priority,
        status: 'RUNNING',
        notes,
      },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating project:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
