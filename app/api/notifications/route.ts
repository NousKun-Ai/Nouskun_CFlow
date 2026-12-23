import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDefaultOwner, getActiveMemberFromCookies } from '@/lib/auth-member';

export async function GET(request: Request) {
  try {
    await ensureDefaultOwner();
    const member = await getActiveMemberFromCookies();
    if (!member) {
      return NextResponse.json({ notifications: [], unreadCount: 0, byBrand: {} });
    }

    const { searchParams } = new URL(request.url);
    const brandSlug = searchParams.get('brandSlug');

    const where: any = { recipientEmail: member.email.toLowerCase() };
    if (brandSlug) where.brandSlug = brandSlug;

    const notifications = await prisma.appNotification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 40,
    });

    const unreadRows = await prisma.appNotification.findMany({
      where: {
        recipientEmail: member.email.toLowerCase(),
        isRead: false,
      },
      select: { brandSlug: true },
    });

    const byBrand: Record<string, number> = {};
    for (const r of unreadRows) {
      if (r.brandSlug) {
        byBrand[r.brandSlug] = (byBrand[r.brandSlug] || 0) + 1;
      }
    }

    return NextResponse.json({
      notifications,
      unreadCount: unreadRows.length,
      byBrand,
    });
  } catch (error: any) {
    console.error('Error fetching notifications:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const member = await getActiveMemberFromCookies();
    if (!member) {
      return NextResponse.json({ success: false }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    if (body.markAllRead) {
      const where: any = {
        recipientEmail: member.email.toLowerCase(),
        isRead: false,
      };
      if (body.brandSlug) where.brandSlug = String(body.brandSlug);
      await prisma.appNotification.updateMany({
        where,
        data: { isRead: true },
      });
    } else if (body.id) {
      await prisma.appNotification.updateMany({
        where: {
          id: String(body.id),
          recipientEmail: member.email.toLowerCase(),
        },
        data: { isRead: true },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error updating notifications:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
