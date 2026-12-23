import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { executePublishJob } from '@/lib/instagram-service';
import { getTodayIST, getCurrentTimeIST } from '@/lib/ist-date';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { contentItemId } = body;

    if (!contentItemId) {
      return NextResponse.json({ error: 'contentItemId is required' }, { status: 400 });
    }

    // Check if there is an existing job or create a fast-track test job
    let job = await prisma.publishJob.findFirst({
      where: {
        contentItemId,
        status: { in: ['PENDING', 'PROCESSING'] },
      },
      orderBy: { createdAt: 'desc' },
    });

    const item = await prisma.contentItem.findUnique({
      where: { id: contentItemId },
    });

    if (!item) {
      return NextResponse.json({ error: 'Content item not found' }, { status: 404 });
    }

    // Prevent duplicate publication on retries if already published
    if (item.status === 'PUBLISHED' && item.instagramMediaId) {
      return NextResponse.json({
        success: true,
        result: {
          success: true,
          jobId: job?.id || 'already_published',
          status: 'COMPLETED',
          instagramMediaId: item.instagramMediaId,
          instagramPermalink: item.instagramPermalink,
          logs: ['Post is already published. Duplicate publish prevented.'],
        },
        item: await prisma.contentItem.findUnique({
          where: { id: contentItemId },
          include: { brand: true },
        }),
      });
    }

    if (!job) {
      // Create a job for immediate execution
      const idempotencyKey = `instant_${contentItemId}_${Date.now()}`;
      job = await prisma.publishJob.create({
        data: {
          contentItemId,
          brandId: item.brandId,
          scheduledFor: new Date(),
          status: 'PENDING',
          idempotencyKey,
          logsJson: JSON.stringify([
            `[${new Date().toISOString()}] Manual instant publish requested via Post Composer.`,
          ]),
        },
      });
    }

    const result = await executePublishJob(job.id);

    const updatedItem = await prisma.contentItem.findUnique({
      where: { id: contentItemId },
      include: { brand: true },
    });

    return NextResponse.json({
      success: result.success,
      result,
      item: updatedItem,
    });
  } catch (error: any) {
    console.error('Error running test publish:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
