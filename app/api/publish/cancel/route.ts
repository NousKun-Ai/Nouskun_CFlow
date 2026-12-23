import { NextResponse } from 'next/server';
import { cancelSchedule } from '@/lib/instagram-service';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { contentItemId } = body;

    if (!contentItemId) {
      return NextResponse.json({ error: 'contentItemId is required' }, { status: 400 });
    }

    const { item } = await cancelSchedule(contentItemId);
    return NextResponse.json({ success: true, item });
  } catch (error: any) {
    console.error('Error canceling schedule:', error);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
