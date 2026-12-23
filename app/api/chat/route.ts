import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  ensureDefaultOwner,
  formatMember,
  getActiveMemberFromCookies,
  getBrandChatMembers,
} from '@/lib/auth-member';

function parseMentions(raw?: string | null): string[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const brandSlug = searchParams.get('brandSlug');

    if (!brandSlug) {
      return NextResponse.json({ error: 'brandSlug is required' }, { status: 400 });
    }

    const brand = await prisma.brand.findFirst({
      where: { OR: [{ slug: brandSlug }, { id: brandSlug }] },
    });

    if (!brand) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }

    const [messages, members] = await Promise.all([
      prisma.chatMessage.findMany({
        where: { brandId: brand.id },
        orderBy: { createdAt: 'asc' },
        take: 250,
        include: {
          replyTo: {
            select: {
              id: true,
              senderName: true,
              senderEmail: true,
              body: true,
              messageType: true,
            },
          },
        },
      }),
      getBrandChatMembers(brand.slug),
    ]);

    return NextResponse.json({
      brand: {
        id: brand.id,
        slug: brand.slug,
        name: brand.name,
      },
      members,
      messages: messages.map((m) => ({
        id: m.id,
        brandId: m.brandId,
        senderEmail: m.senderEmail,
        senderName: m.senderName,
        senderRole: m.senderRole,
        body: m.body,
        messageType: m.messageType,
        mentions: parseMentions(m.mentionsJson),
        replyToId: m.replyToId,
        replyTo: m.replyTo,
        createdAt: m.createdAt,
      })),
    });
  } catch (error: any) {
    console.error('Error loading chat:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureDefaultOwner();
    const body = await request.json();
    const brandSlug = String(body.brandSlug || '').trim();
    const messageType = body.messageType === 'UPDATE' ? 'UPDATE' : 'MESSAGE';
    const rawText = String(body.body || '').trim();
    const text = rawText || (messageType === 'UPDATE' ? 'Updated ✅' : '');
    const replyToId = body.replyToId ? String(body.replyToId) : null;

    if (!brandSlug) {
      return NextResponse.json({ error: 'brandSlug is required' }, { status: 400 });
    }
    if (!text) {
      return NextResponse.json({ error: 'Message text cannot be empty' }, { status: 400 });
    }

    const brand = await prisma.brand.findFirst({
      where: { OR: [{ slug: brandSlug }, { id: brandSlug }] },
    });
    if (!brand) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 });
    }

    // Resolve active sender from session cookie
    let sender = await getActiveMemberFromCookies();
    if (!sender) {
      const fallback = await ensureDefaultOwner();
      sender = formatMember(fallback);
    }

    // All connected members (all TEAM + clients assigned to this brand)
    const connectedMembers = await getBrandChatMembers(brand.slug);

    // Detect explicit + @Name / @email mentions
    const mentionSet = new Set<string>();
    if (Array.isArray(body.mentions)) {
      for (const em of body.mentions) {
        if (typeof em === 'string' && em.includes('@')) {
          mentionSet.add(em.trim().toLowerCase());
        }
      }
    }
    const lowerText = text.toLowerCase();
    for (const m of connectedMembers) {
      const firstToken = m.name.split(/\s+/)[0]?.toLowerCase();
      if (
        lowerText.includes(`@${m.name.toLowerCase()}`) ||
        lowerText.includes(`@${m.email.toLowerCase()}`) ||
        (firstToken && lowerText.includes(`@${firstToken}`))
      ) {
        mentionSet.add(m.email.toLowerCase());
      }
    }
    const mentions = Array.from(mentionSet);

    // Create message
    const created = await prisma.chatMessage.create({
      data: {
        brandId: brand.id,
        senderEmail: sender.email.toLowerCase(),
        senderName: sender.name,
        senderRole: sender.role,
        body: text,
        messageType,
        mentionsJson: JSON.stringify(mentions),
        replyToId,
      },
      include: {
        replyTo: {
          select: {
            id: true,
            senderName: true,
            senderEmail: true,
            body: true,
            messageType: true,
          },
        },
      },
    });

    // Build deduplicated notifications for connected members (excluding sender)
    const recipientType = new Map<string, 'UPDATE' | 'MENTION' | 'REPLY' | 'MESSAGE'>();

    const setHigherPriority = (
      email: string,
      type: 'UPDATE' | 'MENTION' | 'REPLY' | 'MESSAGE'
    ) => {
      const key = email.toLowerCase();
      if (key === sender!.email.toLowerCase()) return;
      const rank = { UPDATE: 4, MENTION: 3, REPLY: 2, MESSAGE: 1 };
      const existing = recipientType.get(key);
      if (!existing || rank[type] > rank[existing]) {
        recipientType.set(key, type);
      }
    };

    // 1. Everyone connected to the brand chat gets a message notification
    for (const member of connectedMembers) {
      if (messageType === 'UPDATE' && member.role === 'TEAM') {
        setHigherPriority(member.email, 'UPDATE');
      } else {
        setHigherPriority(member.email, 'MESSAGE');
      }
    }

    // 2. If replied to someone, elevate to REPLY
    if (created.replyTo?.senderEmail) {
      setHigherPriority(created.replyTo.senderEmail, 'REPLY');
    }

    // 3. Tagged members get MENTION (unless already UPDATE for team)
    for (const email of mentions) {
      setHigherPriority(email, messageType === 'UPDATE' ? 'UPDATE' : 'MENTION');
    }

    const preview =
      messageType === 'UPDATE'
        ? `${sender.name} marked an update in ${brand.name}: "${text.slice(0, 120)}"`
        : `${sender.name}: ${text.slice(0, 140)}`;

    const notifRows = Array.from(recipientType.entries()).map(([recipientEmail, type]) => ({
      recipientEmail,
      brandId: brand.id,
      brandSlug: brand.slug,
      brandName: brand.name,
      senderEmail: sender!.email.toLowerCase(),
      senderName: sender!.name,
      messageId: created.id,
      type,
      preview,
      isRead: false,
    }));

    if (notifRows.length > 0) {
      await prisma.appNotification.createMany({ data: notifRows });
    }

    return NextResponse.json(
      {
        message: {
          id: created.id,
          brandId: created.brandId,
          senderEmail: created.senderEmail,
          senderName: created.senderName,
          senderRole: created.senderRole,
          body: created.body,
          messageType: created.messageType,
          mentions,
          replyToId: created.replyToId,
          replyTo: created.replyTo,
          createdAt: created.createdAt,
        },
        notifiedCount: notifRows.length,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error sending chat message:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
