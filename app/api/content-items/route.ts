import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getTodayIST } from '@/lib/ist-date';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const brandId = searchParams.get('brandId');
    const brandSlug = searchParams.get('brandSlug');
    const date = searchParams.get('date');
    const isToday = searchParams.get('today') === 'true';
    const month = searchParams.get('month'); // "YYYY-MM"

    const todayDateStr = getTodayIST();

    // If fetching for today's Home section
    if (isToday) {
      // Get all brands
      const brands = await prisma.brand.findMany({
        orderBy: { createdAt: 'asc' },
        include: {
          contentItems: {
            where: { plannedDate: todayDateStr },
            orderBy: [{ plannedTime: 'asc' }, { createdAt: 'asc' }],
          },
        },
      });

      return NextResponse.json({
        today: todayDateStr,
        brandsWithItems: brands.map((b) => ({
          brand: {
            id: b.id,
            name: b.name,
            slug: b.slug,
            handle: b.handle,
            notionUrl: b.notionUrl,
            instagramConnected: b.instagramConnected,
          },
          items: b.contentItems,
        })),
      });
    }

    const whereClause: any = {};

    if (brandId) {
      whereClause.brandId = brandId;
    } else if (brandSlug) {
      const brand = await prisma.brand.findFirst({
        where: { OR: [{ slug: brandSlug }, { id: brandSlug }] },
      });
      if (brand) {
        whereClause.brandId = brand.id;
      }
    }

    if (date) {
      whereClause.plannedDate = date;
    } else if (month) {
      whereClause.plannedDate = {
        startsWith: month,
      };
    }

    const items = await prisma.contentItem.findMany({
      where: whereClause,
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
      orderBy: [{ plannedDate: 'asc' }, { plannedTime: 'asc' }, { createdAt: 'asc' }],
    });

    return NextResponse.json({ items });
  } catch (error: any) {
    console.error('Error fetching content items:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      brandId,
      brandSlug,
      title = 'Untitled Content',
      format = 'REEL',
      entryType = 'PLAN',
      plannedDate = getTodayIST(),
      plannedTime = '18:00',
      status = 'IDEA',
      contentPillar,
      shootDate,
      objective,
      concept,
      conceptDocUrl,
      conceptDocName,
      openingHook,
      keyMessage,
      callToAction,
      captionDraft,
      captionCta,
      chatgptUrl,
      audioUrl,
      audioNotes,
      pendingChanges,
      changeStatus = 'NONE',
      referencesJson = '[]',
      galleryUrlsJson = '[]',
      scriptBreakdownJson = '[]',
      checklistJson = '[]',
      location,
      people,
      props,
      shotList,
      framing,
      filmingNotes,
      owner,
      feedback,
      approvalNotes,
      externalLinks,
      mediaUrlsJson = '[]',
      holdForAudio = false,
    } = body;

    let targetBrandId = brandId;
    if (!targetBrandId && brandSlug) {
      const brand = await prisma.brand.findFirst({
        where: { OR: [{ slug: brandSlug }, { id: brandSlug }] },
      });
      if (brand) targetBrandId = brand.id;
    }

    if (!targetBrandId) {
      return NextResponse.json({ error: 'Valid brandId or brandSlug is required' }, { status: 400 });
    }

    const item = await prisma.contentItem.create({
      data: {
        brandId: targetBrandId,
        title: title.trim() || 'Untitled Content',
        format,
        entryType: entryType === 'POST' ? 'POST' : 'PLAN',
        plannedDate,
        plannedTime: plannedTime || null,
        shootDate: shootDate || null,
        status,
        contentPillar: contentPillar || null,
        objective: objective || null,
        concept: concept || null,
        conceptDocUrl: conceptDocUrl || null,
        conceptDocName: conceptDocName || null,
        openingHook: openingHook || null,
        keyMessage: keyMessage || null,
        callToAction: callToAction || null,
        captionDraft: captionDraft || null,
        captionCta: captionCta || null,
        chatgptUrl: chatgptUrl || null,
        audioUrl: audioUrl || null,
        audioNotes: audioNotes || null,
        pendingChanges: pendingChanges || null,
        changeStatus: changeStatus || 'NONE',
        referencesJson: typeof referencesJson === 'string' ? referencesJson : JSON.stringify(referencesJson),
        galleryUrlsJson: typeof galleryUrlsJson === 'string' ? galleryUrlsJson : JSON.stringify(galleryUrlsJson),
        scriptBreakdownJson: typeof scriptBreakdownJson === 'string' ? scriptBreakdownJson : JSON.stringify(scriptBreakdownJson),
        checklistJson: typeof checklistJson === 'string' ? checklistJson : JSON.stringify(checklistJson),
        location: location || null,
        people: people || null,
        props: props || null,
        shotList: shotList || null,
        framing: framing || null,
        filmingNotes: filmingNotes || null,
        owner: owner || null,
        feedback: feedback || null,
        approvalNotes: approvalNotes || null,
        externalLinks: externalLinks || null,
        mediaUrlsJson: typeof mediaUrlsJson === 'string' ? mediaUrlsJson : JSON.stringify(mediaUrlsJson),
        holdForAudio: Boolean(holdForAudio),
      },
      include: {
        brand: {
          select: { id: true, name: true, slug: true, handle: true },
        },
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating content item:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
