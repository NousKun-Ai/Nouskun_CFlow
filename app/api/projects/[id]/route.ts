import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const VALID_PRIORITIES = new Set(['HIGH', 'MEDIUM', 'LOW']);
const VALID_STATUSES = new Set(['RUNNING', 'DONE']);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const existing = await prisma.projectDeadline.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const data: Record<string, any> = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) return NextResponse.json({ error: 'Project name cannot be empty' }, { status: 400 });
      data.name = name;
    }
    if (body.deadline !== undefined) {
      const deadline = String(body.deadline).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
        return NextResponse.json({ error: 'Deadline must be YYYY-MM-DD' }, { status: 400 });
      }
      data.deadline = deadline;
    }
    if (body.deadlineTime !== undefined) {
      data.deadlineTime = body.deadlineTime ? String(body.deadlineTime).trim() : null;
    }
    if (body.priority !== undefined) {
      const p = String(body.priority).toUpperCase();
      if (VALID_PRIORITIES.has(p)) data.priority = p;
    }
    if (body.status !== undefined) {
      const s = String(body.status).toUpperCase();
      if (VALID_STATUSES.has(s)) {
        data.status = s;
        data.completedAt = s === 'DONE' ? new Date() : null;
      }
    }
    if (body.notes !== undefined) {
      data.notes = body.notes ? String(body.notes).trim() : null;
    }

    const project = await prisma.projectDeadline.update({
      where: { id },
      data,
    });

    return NextResponse.json({ project });
  } catch (error: any) {
    console.error('Error updating project:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.projectDeadline.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting project:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
