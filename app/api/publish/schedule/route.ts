import { NextResponse } from 'next/server';
import { scheduleContentItem } from '@/lib/instagram-service';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { contentItemId, scheduledDate, scheduledTimeIst } = body;

    if (!contentItemId) {
      return NextResponse.json({ error: 'contentItemId is required' }, { status: 400 });
    }
    if (!scheduledDate || !scheduledTimeIst) {
      return NextResponse.json(
        { error: 'Both scheduledDate (YYYY-MM-DD) and scheduledTimeIst (HH:mm) are required' },
        { status: 400 }
      );
    }

    const { job, item } = await scheduleContentItem({
      contentItemId,
      scheduledDate,
      scheduledTimeIst,
    });

    return NextResponse.json({ success: true, job, item });
  } catch (error: any) {
    console.error('Error scheduling post:', error);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
