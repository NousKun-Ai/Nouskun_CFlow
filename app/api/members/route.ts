import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDefaultOwner, formatMember, getBrandChatMembers } from '@/lib/auth-member';

export async function GET(request: Request) {
  try {
    await ensureDefaultOwner();
    const { searchParams } = new URL(request.url);
    const brandSlug = searchParams.get('brandSlug');

    if (brandSlug) {
      const members = await getBrandChatMembers(brandSlug);
      return NextResponse.json({ members });
    }

    const all = await prisma.workspaceMember.findMany({
      orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
    });
    return NextResponse.json({ members: all.map(formatMember) });
  } catch (error: any) {
    console.error('Error fetching members:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const role = body.role === 'CLIENT' ? 'CLIENT' : 'TEAM';
    const brandSlugs = Array.isArray(body.brandSlugs) ? body.brandSlugs : [];
    const title = body.title ? String(body.title).trim() : null;

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const member = await prisma.workspaceMember.upsert({
      where: { email },
      update: {
        name,
        role,
        brandSlugs: JSON.stringify(brandSlugs),
        title,
      },
      create: {
        email,
        name,
        role,
        brandSlugs: JSON.stringify(brandSlugs),
        title,
      },
    });

    return NextResponse.json({ member: formatMember(member) }, { status: 201 });
  } catch (error: any) {
    console.error('Error saving member:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
