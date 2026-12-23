import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';

function generateMcpKey(): string {
  return `nk_mcp_${crypto.randomBytes(16).toString('hex')}`;
}

function maskKey(key?: string | null): string {
  if (!key) return '';
  if (key.length <= 8) return '••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

async function ensureSettings() {
  let settings = await prisma.userSettings.findUnique({
    where: { id: 'default' },
  });

  if (!settings) {
    settings = await prisma.userSettings.create({
      data: {
        id: 'default',
        workspaceName: 'NousKūn Brandlabs',
        userName: 'Ashwitha Reddy',
        userEmail: 'ashwitha@nouskun.com',
        timezone: 'Asia/Kolkata',
        testMode: true,
        aiProvider: 'openai',
        autoCaption: true,
        mcpApiKey: generateMcpKey(),
      },
    });
  } else if (!settings.mcpApiKey) {
    settings = await prisma.userSettings.update({
      where: { id: 'default' },
      data: { mcpApiKey: generateMcpKey() },
    });
  }

  return settings;
}

function sanitizeSettings(s: any) {
  const hasOpenaiEnv = Boolean(process.env.OPENAI_API_KEY);
  const hasGeminiEnv = Boolean(process.env.GEMINI_API_KEY);
  return {
    id: s.id,
    workspaceName: s.workspaceName,
    userName: s.userName,
    userEmail: s.userEmail,
    timezone: s.timezone,
    testMode: s.testMode,
    metaAppId: s.metaAppId || '',
    metaAppSecret: s.metaAppSecret ? maskKey(s.metaAppSecret) : '',
    aiProvider: s.aiProvider || 'openai',
    autoCaption: s.autoCaption ?? true,
    hasOpenaiKey: Boolean(s.openaiApiKey) || hasOpenaiEnv,
    hasGeminiKey: Boolean(s.geminiApiKey) || hasGeminiEnv,
    openaiKeyMasked: s.openaiApiKey ? maskKey(s.openaiApiKey) : hasOpenaiEnv ? 'env:OPENAI_API_KEY' : '',
    geminiKeyMasked: s.geminiApiKey ? maskKey(s.geminiApiKey) : hasGeminiEnv ? 'env:GEMINI_API_KEY' : '',
    mcpApiKey: s.mcpApiKey || '',
  };
}

export async function GET() {
  try {
    const settings = await ensureSettings();
    return NextResponse.json({ settings: sanitizeSettings(settings) });
  } catch (error: any) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureSettings();
    const body = await request.json();
    const {
      workspaceName,
      userName,
      userEmail,
      timezone,
      testMode,
      metaAppId,
      metaAppSecret,
      aiProvider,
      openaiApiKey,
      geminiApiKey,
      clearOpenaiKey,
      clearGeminiKey,
      autoCaption,
      regenerateMcpKey,
    } = body;

    const updateData: any = {};
    if (workspaceName !== undefined) updateData.workspaceName = workspaceName.trim();
    if (userName !== undefined) updateData.userName = userName.trim();
    if (userEmail !== undefined) updateData.userEmail = userEmail.trim();
    if (timezone !== undefined) updateData.timezone = timezone;
    if (testMode !== undefined) updateData.testMode = Boolean(testMode);
    if (metaAppId !== undefined) updateData.metaAppId = metaAppId.trim() || null;
    if (metaAppSecret !== undefined && !String(metaAppSecret).includes('••••')) {
      updateData.metaAppSecret = metaAppSecret.trim() || null;
    }
    if (aiProvider === 'openai' || aiProvider === 'gemini') {
      updateData.aiProvider = aiProvider;
    }
    if (autoCaption !== undefined) updateData.autoCaption = Boolean(autoCaption);
    if (clearOpenaiKey) {
      updateData.openaiApiKey = null;
    } else if (typeof openaiApiKey === 'string' && openaiApiKey.trim() && !openaiApiKey.includes('••••')) {
      updateData.openaiApiKey = openaiApiKey.trim();
    }
    if (clearGeminiKey) {
      updateData.geminiApiKey = null;
    } else if (typeof geminiApiKey === 'string' && geminiApiKey.trim() && !geminiApiKey.includes('••••')) {
      updateData.geminiApiKey = geminiApiKey.trim();
    }
    if (regenerateMcpKey) {
      updateData.mcpApiKey = generateMcpKey();
    }

    const updated = await prisma.userSettings.update({
      where: { id: 'default' },
      data: updateData,
    });

    return NextResponse.json({ settings: sanitizeSettings(updated) });
  } catch (error: any) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
