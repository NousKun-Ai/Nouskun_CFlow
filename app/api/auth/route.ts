import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { ensureDefaultOwner, formatMember, getActiveMemberFromCookies } from '@/lib/auth-member';

export async function GET() {
  try {
    const member = await getActiveMemberFromCookies();
    if (!member) {
      return NextResponse.json({ authenticated: false });
    }
    return NextResponse.json({
      authenticated: true,
      user: member,
    });
  } catch (error: any) {
    return NextResponse.json({ authenticated: false, error: error.message });
  }
}

export async function POST(request: Request) {
  try {
    await ensureDefaultOwner();
    const body = await request.json().catch(() => ({}));
    const rawEmail = String(body.email || 'ashwitha@nouskun.com').trim().toLowerCase();
    const rawName = String(body.name || '').trim();

    if (!rawEmail || !rawEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    let member = await prisma.workspaceMember.findUnique({
      where: { email: rawEmail },
    });

    if (!member) {
      // Auto-create member on first email login (defaults to TEAM until assigned otherwise in Settings)
      const derivedName =
        rawName ||
        rawEmail
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

      member = await prisma.workspaceMember.create({
        data: {
          email: rawEmail,
          name: derivedName,
          role: 'TEAM',
          brandSlugs: '[]',
        },
      });
    } else if (rawName && rawName !== member.name && body.updateName === true) {
      member = await prisma.workspaceMember.update({
        where: { id: member.id },
        data: { name: rawName },
      });
    }

    const cookieStore = await cookies();
    cookieStore.set('nk_session', 'authenticated', {
      path: '/',
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 30,
      sameSite: 'lax',
    });
    cookieStore.set('nk_member_email', member.email, {
      path: '/',
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 30,
      sameSite: 'lax',
    });

    return NextResponse.json({
      success: true,
      authenticated: true,
      user: formatMember(member),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete('nk_session');
    cookieStore.delete('nk_member_email');
    return NextResponse.json({ success: true, authenticated: false });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
