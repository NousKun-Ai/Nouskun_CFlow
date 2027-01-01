import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { istToUtcDate } from '@/lib/ist-date';
import { isApprovalStatus, syncApprovedItemToStorage } from '@/lib/storage-sync';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const item = await prisma.contentItem.findUnique({
      where: { id },
      include: {
        brand: true,
        publishJobs: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    if (!item) {
      return NextResponse.json({ error: 'Content item not found' }, { status: 404 });
    }

    return NextResponse.json({ item });
  } catch (error: any) {
    console.error('Error fetching content item:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const existing = await prisma.contentItem.findUnique({
      where: { id },
      include: { brand: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Content item not found' }, { status: 404 });
    }

    // Build update payload
    const dataToUpdate: any = {};

    const fields = [
      'title',
      'format',
      'entryType',
      'plannedDate',
      'plannedTime',
      'shootDate',
      'status',
      'contentPillar',
      'objective',
      'concept',
      'conceptDocUrl',
      'conceptDocName',
      'openingHook',
      'keyMessage',
      'callToAction',
      'captionDraft',
      'captionCta',
      'chatgptUrl',
      'audioUrl',
      'audioNotes',
      'pendingChanges',
      'changeStatus',
      'location',
      'people',
      'props',
      'shotList',
      'framing',
      'filmingNotes',
      'owner',
      'feedback',
      'approvalNotes',
      'externalLinks',
      'coverUrl',
      'holdForAudio',
      'scheduledAt',
      'scheduledTimeIst',
      'publishedAt',
      'instagramMediaId',
      'instagramPermalink',
      'errorMessage',
    ];

    for (const field of fields) {
      if (body[field] !== undefined) {
        dataToUpdate[field] = body[field];
      }
    }

    // Handle JSON fields safely
    if (body.referencesJson !== undefined) {
      dataToUpdate.referencesJson =
        typeof body.referencesJson === 'string'
          ? body.referencesJson
          : JSON.stringify(body.referencesJson);
    }
    if (body.scriptBreakdownJson !== undefined) {
      dataToUpdate.scriptBreakdownJson =
        typeof body.scriptBreakdownJson === 'string'
          ? body.scriptBreakdownJson
          : JSON.stringify(body.scriptBreakdownJson);
    }
    if (body.checklistJson !== undefined) {
      dataToUpdate.checklistJson =
        typeof body.checklistJson === 'string'
          ? body.checklistJson
          : JSON.stringify(body.checklistJson);
    }
    if (body.mediaUrlsJson !== undefined) {
      dataToUpdate.mediaUrlsJson =
        typeof body.mediaUrlsJson === 'string'
          ? body.mediaUrlsJson
          : JSON.stringify(body.mediaUrlsJson);
    }
    if (body.galleryUrlsJson !== undefined) {
      dataToUpdate.galleryUrlsJson =
        typeof body.galleryUrlsJson === 'string'
          ? body.galleryUrlsJson
          : JSON.stringify(body.galleryUrlsJson);
    }

    // If plannedDate or plannedTime changed while scheduled, synchronize publish job
    const newDate = dataToUpdate.plannedDate || existing.plannedDate;
    const newTime = dataToUpdate.plannedTime || existing.plannedTime || '18:00';

    if (
      existing.status === 'SCHEDULED' &&
      (dataToUpdate.plannedDate !== undefined || dataToUpdate.plannedTime !== undefined)
    ) {
      const updatedUtc = istToUtcDate(newDate, newTime);
      dataToUpdate.scheduledAt = updatedUtc;
      dataToUpdate.scheduledTimeIst = newTime;

      // Update pending publish job
      await prisma.publishJob.updateMany({
        where: {
          contentItemId: id,
          status: 'PENDING',
        },
        data: {
          scheduledFor: updatedUtc,
        },
      });
    }

    const updated = await prisma.contentItem.update({
      where: { id },
      data: dataToUpdate,
      include: {
        brand: true,
        publishJobs: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    // Automatically save approved / posted media into the brand's Images or Videos Storage doc
    let storageSync: {
      savedCount: number;
      skippedCount: number;
      categories: { IMAGE: number; VIDEO: number; OTHER: number };
    } | null = null;
    const statusTouched =
      dataToUpdate.status !== undefined ||
      dataToUpdate.changeStatus !== undefined ||
      dataToUpdate.mediaUrlsJson !== undefined ||
      dataToUpdate.galleryUrlsJson !== undefined;
    if (statusTouched && isApprovalStatus(updated.status, updated.changeStatus)) {
      try {
        storageSync = await syncApprovedItemToStorage(updated.id);
      } catch (syncErr) {
        console.error('Failed to auto-sync approved item to storage:', syncErr);
      }
    }

    return NextResponse.json({ item: updated, storageSync });
  } catch (error: any) {
    console.error('Error updating content item:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.contentItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting content item:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
