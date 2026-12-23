import { NextResponse } from 'next/server';
import { runWorkerQueue } from '@/lib/instagram-service';
import { getSchedulerStatus, runSchedulerTick, startPublishScheduler } from '@/lib/scheduler';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    startPublishScheduler();
    const { searchParams } = new URL(request.url);
    const trigger = searchParams.get('run');

    if (trigger === 'true') {
      const summary = await runSchedulerTick();
      return NextResponse.json({
        status: 'ok',
        summary,
        scheduler: getSchedulerStatus(),
        timestamp: new Date().toISOString(),
      });
    }

    // Return current queue & live scheduler status
    const pendingCount = await prisma.publishJob.count({
      where: { status: 'PENDING' },
    });
    const recentJobs = await prisma.publishJob.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        contentItem: {
          select: { title: true, plannedDate: true, plannedTime: true, brand: { select: { name: true } } },
        },
      },
    });

    return NextResponse.json({
      queueStatus: 'idle',
      scheduler: getSchedulerStatus(),
      pendingCount,
      recentJobs,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Worker error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST() {
  try {
    startPublishScheduler();
    const summary = await runSchedulerTick();
    return NextResponse.json({
      status: 'ok',
      summary,
      scheduler: getSchedulerStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Worker run error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
