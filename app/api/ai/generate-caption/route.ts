import { NextResponse } from 'next/server';
import { generateCaptionForContentItem } from '@/lib/ai-caption';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { contentItemId, extraContext, mediaUrls, saveToDb = true } = body;

    if (!contentItemId) {
      return NextResponse.json(
        { error: 'contentItemId is required' },
        { status: 400 }
      );
    }

    const result = await generateCaptionForContentItem({
      contentItemId,
      extraContext,
      mediaUrlsOverride: Array.isArray(mediaUrls) ? mediaUrls : undefined,
      saveToDb: Boolean(saveToDb),
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error('AI caption generation failed:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate caption' },
      { status: 500 }
    );
  }
}
