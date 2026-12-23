import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { formatMember } from '@/lib/auth-member';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const data: any = {};

    if (body.name !== undefined) data.name = String(body.name).trim();
    if (body.email !== undefined) data.email = String(body.email).trim().toLowerCase();
    if (body.role === 'TEAM' || body.role === 'CLIENT') data.role = body.role;
    if (Array.isArray(body.brandSlugs)) data.brandSlugs = JSON.stringify(body.brandSlugs);
    if (body.title !== undefined) data.title = body.title ? String(body.title).trim() : null;

    const updated = await prisma.workspaceMember.update({
      where: { id },
      data,
    });
    return NextResponse.json({ member: formatMember(updated) });
  } catch (error: any) {
    console.error('Error updating member:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.workspaceMember.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting member:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
