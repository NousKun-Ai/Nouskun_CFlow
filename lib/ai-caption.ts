import { readFile } from 'fs/promises';
import path from 'path';
import { prisma } from './prisma';

const IMAGE_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

interface InlineImage {
  mimeType: string;
  base64: string;
  dataUrl: string;
}

async function loadImageForVision(url: string): Promise<InlineImage | null> {
  try {
    if (!url || /\.(mp4|mov|webm|m4v|zip|pdf|doc|docx)(\?.*)?$/i.test(url)) {
      return null;
    }

    // Local uploaded files served via /api/uploads/ or /uploads/
    if (url.startsWith('/api/uploads/') || url.startsWith('/uploads/')) {
      const filename = path.basename(url.split('?')[0]);
      const ext = path.extname(filename).toLowerCase();
      const mimeType = IMAGE_MIME[ext];
      if (!mimeType) return null;

      const filePath = path.join(process.cwd(), 'public', 'uploads', filename);
      const buf = await readFile(filePath);
      const base64 = buf.toString('base64');
      return {
        mimeType,
        base64,
        dataUrl: `data:${mimeType};base64,${base64}`,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export interface GenerateCaptionResult {
  caption: string;
  provider: 'openai' | 'gemini' | 'local-draft';
  needsApiKey: boolean;
  usedImages: number;
  message?: string;
}

export async function generateCaptionForContentItem(params: {
  contentItemId: string;
  extraContext?: string;
  mediaUrlsOverride?: string[];
  saveToDb?: boolean;
}): Promise<GenerateCaptionResult> {
  const { contentItemId, extraContext = '', mediaUrlsOverride, saveToDb = true } = params;

  const item = await prisma.contentItem.findUnique({
    where: { id: contentItemId },
    include: { brand: true },
  });

  if (!item) {
    throw new Error('Content item not found');
  }

  const settings = await prisma.userSettings.findUnique({ where: { id: 'default' } });
  const openaiKey = settings?.openaiApiKey || process.env.OPENAI_API_KEY || '';
  const geminiKey = settings?.geminiApiKey || process.env.GEMINI_API_KEY || '';
  const preferredProvider = settings?.aiProvider === 'gemini' ? 'gemini' : 'openai';

  let mediaUrls: string[] = [];
  if (Array.isArray(mediaUrlsOverride)) {
    mediaUrls = mediaUrlsOverride;
  } else {
    try {
      const parsed = JSON.parse(item.mediaUrlsJson || '[]');
      mediaUrls = Array.isArray(parsed) ? parsed : [];
    } catch {
      mediaUrls = [];
    }
  }

  // Gather up to 4 images for vision analysis
  const loadedImages: InlineImage[] = [];
  const externalImageUrls: string[] = [];
  for (const url of mediaUrls.slice(0, 4)) {
    const localImg = await loadImageForVision(url);
    if (localImg) {
      loadedImages.push(localImg);
    } else if (/^https?:\/\//i.test(url) && !/\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(url)) {
      externalImageUrls.push(url);
    }
  }

  const brand = item.brand;
  const brandHandle = brand.handle
    ? brand.handle.startsWith('@')
      ? brand.handle
      : `@${brand.handle}`
    : '';

  const systemPrompt = [
    `You are the dedicated Instagram copywriter for "${brand.name}"${brandHandle ? ` (${brandHandle})` : ''}.`,
    brand.brandLanguage?.trim()
      ? `\nSTRICT BRAND LANGUAGE & VOICE GUIDE:\n${brand.brandLanguage.trim()}`
      : `\nWrite in a refined, editorial, authentic Instagram voice tailored to ${brand.name}.`,
    `\nRules:`,
    `- Return ONLY the final ready-to-post Instagram caption.`,
    `- Follow the brand language guide's exact rules for spelling, word count, tone, emojis, SEO keywords in brackets (if requested), CTA, and hashtag count.`,
    `- Do NOT wrap the response in quotes or add preamble/explanation.`,
    `- If poster/image assets are attached, read the visual content and any on-image text carefully so the caption matches the actual poster.`,
    `- Never invent product details, ingredients, partnerships, or health claims.`,
  ].join('\n');

  let scriptSummary = '';
  try {
    const rows = JSON.parse(item.scriptBreakdownJson || '[]');
    if (Array.isArray(rows) && rows.length > 0) {
      scriptSummary = rows
        .slice(0, 5)
        .map((r: any, idx: number) => `Scene/Slide ${idx + 1}: ${r.onScreenText || ''} ${r.visual || ''} ${r.dialogue || ''}`.trim())
        .filter(Boolean)
        .join(' | ');
    }
  } catch {
    scriptSummary = '';
  }

  const contextLines = [
    `Brand: ${brand.name}`,
    `Format: ${item.format}`,
    item.title && item.title !== 'Untitled Post' ? `Post title: ${item.title}` : '',
    `Planned date: ${item.plannedDate}`,
    item.contentPillar ? `Content pillar: ${item.contentPillar}` : '',
    item.objective ? `Objective: ${item.objective}` : '',
    item.concept ? `Concept: ${item.concept}` : '',
    item.openingHook ? `Hook: ${item.openingHook}` : '',
    item.keyMessage ? `Key message: ${item.keyMessage}` : '',
    item.callToAction || item.captionCta ? `CTA: ${item.callToAction || item.captionCta}` : '',
    scriptSummary ? `Script/Slides: ${scriptSummary}` : '',
    item.audioNotes ? `Audio vibe/notes: ${item.audioNotes}` : '',
    item.pendingChanges ? `Revision notes to honor: ${item.pendingChanges}` : '',
    item.captionDraft ? `Previous caption draft (refine/update for the latest media): ${item.captionDraft}` : '',
    mediaUrls.length > 0 ? `Attached media count: ${mediaUrls.length} file(s)` : '',
    extraContext.trim() ? `Extra instruction from user: ${extraContext.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const userPrompt = `Write an updated Instagram caption for this post based on the brand language, attached media (if any), and context below:\n\n${contextLines}`;

  // Choose active provider
  const tryOpenAI = async (): Promise<string> => {
    const content: any[] = [{ type: 'text', text: userPrompt }];
    for (const img of loadedImages) {
      content.push({ type: 'image_url', image_url: { url: img.dataUrl } });
    }
    for (const extUrl of externalImageUrls) {
      content.push({ type: 'image_url', image_url: { url: extUrl } });
    }

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 600,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('OpenAI returned an empty caption');
    return text;
  };

  const tryGemini = async (): Promise<string> => {
    const parts: any[] = [{ text: `${systemPrompt}\n\n${userPrompt}` }];
    for (const img of loadedImages) {
      parts.push({
        inlineData: {
          mimeType: img.mimeType,
          data: img.base64,
        },
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 600,
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new Error('Gemini returned an empty caption');
    return text;
  };

  let caption = '';
  let provider: 'openai' | 'gemini' | 'local-draft' = 'local-draft';
  let needsApiKey = false;
  let message: string | undefined;

  if (preferredProvider === 'gemini' && geminiKey) {
    caption = await tryGemini();
    provider = 'gemini';
  } else if (preferredProvider === 'openai' && openaiKey) {
    caption = await tryOpenAI();
    provider = 'openai';
  } else if (openaiKey) {
    caption = await tryOpenAI();
    provider = 'openai';
  } else if (geminiKey) {
    caption = await tryGemini();
    provider = 'gemini';
  } else {
    // Immediate local brand-language draft until an AI API key is added or ChatGPT updates via MCP
    needsApiKey = true;
    const tagSlug = brand.name.replace(/[^a-zA-Z0-9]/g, '');
    const formatWord =
      item.format === 'REEL'
        ? 'reel'
        : item.format === 'CAROUSEL'
        ? 'carousel'
        : 'poster';
    const opening =
      item.openingHook?.trim() ||
      (item.title && item.title !== 'Untitled Post'
        ? item.title
        : `New from ${brand.name}.`);
    const bodyLine =
      item.keyMessage?.trim() ||
      item.concept?.trim() ||
      (extraContext.trim() ? extraContext.trim() : `Crafted in the signature voice of ${brand.name} — ready to refine with your latest ${formatWord}.`);
    const cta =
      item.callToAction?.trim() ||
      item.captionCta?.trim() ||
      'Save this post & share it with someone who gets it.';
    const langHint = brand.brandLanguage?.trim()
      ? `\n\n[Brand language applied — connect an OpenAI or Gemini API key in Settings, or update directly from ChatGPT via MCP]`
      : '';

    caption = `${opening}\n\n${bodyLine}\n\n${cta}\n\n#${tagSlug} #NousKunBrandlabs${langHint}`;
    message =
      'Draft caption auto-filled using post details. Add an OpenAI or Gemini API key in Settings for full vision AI captions that read your uploaded poster/image directly, or connect ChatGPT via MCP.';
  }

  if (saveToDb && caption) {
    await prisma.contentItem.update({
      where: { id: contentItemId },
      data: { captionDraft: caption },
    });
  }

  return {
    caption,
    provider,
    needsApiKey,
    usedImages: loadedImages.length + externalImageUrls.length,
    message,
  };
}
