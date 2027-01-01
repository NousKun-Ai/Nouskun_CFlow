import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept, Mcp-Session-Id, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

const MCP_TOOLS = [
  {
    name: 'list_brands',
    description:
      'List all client brands in NousKūn Social Media Organiser along with their slugs, Instagram handles, and brand language guides.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_brand_language',
    description:
      'Get the saved brand language, tone of voice, and writing rules for a specific brand.',
    inputSchema: {
      type: 'object',
      properties: {
        brandSlug: { type: 'string', description: 'Brand slug (e.g. nastea-rituals, the-baseline)' },
      },
      required: ['brandSlug'],
    },
  },
  {
    name: 'update_brand_language',
    description:
      'Save or replace the brand language / tone-of-voice guide for a brand so future auto-captions follow it.',
    inputSchema: {
      type: 'object',
      properties: {
        brandSlug: { type: 'string', description: 'Brand slug (e.g. nastea-rituals, the-baseline)' },
        brandLanguage: { type: 'string', description: 'Full brand voice, vocabulary, emoji, hashtag, and CTA rules.' },
      },
      required: ['brandSlug', 'brandLanguage'],
    },
  },
  {
    name: 'list_posts',
    description:
      'List Instagram posts/content items, optionally filtered by brand slug, planned date (YYYY-MM-DD), or change status.',
    inputSchema: {
      type: 'object',
      properties: {
        brandSlug: { type: 'string', description: 'Optional brand slug filter' },
        date: { type: 'string', description: 'Optional date filter in YYYY-MM-DD' },
        changeStatus: {
          type: 'string',
          enum: ['NONE', 'PENDING_CHANGES', 'CHANGES_UPDATED', 'APPROVED', 'SCHEDULED', 'POSTED'],
          description: 'Optional change status filter',
        },
        limit: { type: 'number', description: 'Max number of posts to return (default 25)' },
      },
    },
  },
  {
    name: 'get_post',
    description:
      'Fetch full details for a single post by contentItemId OR by brandSlug + date, including its brand language, caption, media URLs, ChatGPT link, audio link, and pending changes.',
    inputSchema: {
      type: 'object',
      properties: {
        contentItemId: { type: 'string', description: 'Exact ContentItem ID' },
        brandSlug: { type: 'string', description: 'Brand slug (used with date if no contentItemId)' },
        date: { type: 'string', description: 'Date in YYYY-MM-DD (used with brandSlug if no contentItemId)' },
      },
    },
  },
  {
    name: 'update_post_caption',
    description:
      'Directly update and save the Instagram caption (and optional CTA or ChatGPT chat link) for a post in the organiser.',
    inputSchema: {
      type: 'object',
      properties: {
        contentItemId: { type: 'string', description: 'Exact ContentItem ID to update' },
        caption: { type: 'string', description: 'Final Instagram caption including line breaks, CTA, and hashtags' },
        captionCta: { type: 'string', description: 'Optional short CTA note' },
        chatgptUrl: { type: 'string', description: 'Optional ChatGPT conversation URL to link to this post' },
      },
      required: ['contentItemId', 'caption'],
    },
  },
  {
    name: 'update_post_changes',
    description:
      'Write pending changes or mark changes as updated for a post. This immediately updates the badge below the date number on the calendar.',
    inputSchema: {
      type: 'object',
      properties: {
        contentItemId: { type: 'string', description: 'Exact ContentItem ID' },
        changeStatus: {
          type: 'string',
          enum: ['NONE', 'PENDING_CHANGES', 'CHANGES_UPDATED', 'APPROVED', 'SCHEDULED', 'POSTED'],
          description: 'Status badge shown below the calendar date',
        },
        pendingChanges: { type: 'string', description: 'Notes describing what changes are needed or were made' },
      },
      required: ['contentItemId', 'changeStatus'],
    },
  },
  {
    name: 'update_post_audio',
    description: 'Attach or update the audio link and audio notes for a post.',
    inputSchema: {
      type: 'object',
      properties: {
        contentItemId: { type: 'string', description: 'Exact ContentItem ID' },
        audioUrl: { type: 'string', description: 'Instagram audio, Spotify, or Drive audio URL' },
        audioNotes: { type: 'string', description: 'Optional audio timing or vibe notes' },
      },
      required: ['contentItemId', 'audioUrl'],
    },
  },
  {
    name: 'update_post_details',
    description:
      'Update multiple Notion-style fields of a post at once (title, caption, ChatGPT link, audio link, pending changes, change status).',
    inputSchema: {
      type: 'object',
      properties: {
        contentItemId: { type: 'string', description: 'Exact ContentItem ID' },
        title: { type: 'string' },
        caption: { type: 'string' },
        chatgptUrl: { type: 'string' },
        audioUrl: { type: 'string' },
        audioNotes: { type: 'string' },
        pendingChanges: { type: 'string' },
        changeStatus: { type: 'string', enum: ['NONE', 'PENDING_CHANGES', 'CHANGES_UPDATED', 'APPROVED', 'SCHEDULED', 'POSTED'] },
      },
      required: ['contentItemId'],
    },
  },
];

async function getOrCreateMcpKey(): Promise<string> {
  let settings = await prisma.userSettings.findUnique({ where: { id: 'default' } });
  if (!settings) {
    const key = `nk_mcp_${crypto.randomBytes(16).toString('hex')}`;
    settings = await prisma.userSettings.create({
      data: { id: 'default', mcpApiKey: key },
    });
    return key;
  }
  if (!settings.mcpApiKey) {
    const key = `nk_mcp_${crypto.randomBytes(16).toString('hex')}`;
    await prisma.userSettings.update({
      where: { id: 'default' },
      data: { mcpApiKey: key },
    });
    return key;
  }
  return settings.mcpApiKey;
}

async function authorizeRequest(request: Request): Promise<boolean> {
  const expectedKey = process.env.MCP_API_KEY || (await getOrCreateMcpKey());
  if (!expectedKey) return true;

  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token === expectedKey) return true;
  }

  const { searchParams } = new URL(request.url);
  const queryToken = searchParams.get('token');
  if (queryToken && queryToken === expectedKey) return true;

  return false;
}

async function findBrand(brandSlug: string) {
  return prisma.brand.findFirst({
    where: {
      OR: [{ slug: brandSlug }, { id: brandSlug }],
    },
  });
}

function formatPost(item: any) {
  let mediaUrls: string[] = [];
  try {
    const parsed = JSON.parse(item.mediaUrlsJson || '[]');
    mediaUrls = Array.isArray(parsed) ? parsed : [];
  } catch {
    mediaUrls = [];
  }
  return {
    id: item.id,
    brand: item.brand
      ? {
          id: item.brand.id,
          name: item.brand.name,
          slug: item.brand.slug,
          handle: item.brand.handle,
          brandLanguage: item.brand.brandLanguage || '',
        }
      : undefined,
    title: item.title,
    format: item.format,
    plannedDate: item.plannedDate,
    plannedTime: item.plannedTime,
    status: item.status,
    captionDraft: item.captionDraft || '',
    captionCta: item.captionCta || '',
    chatgptUrl: item.chatgptUrl || '',
    audioUrl: item.audioUrl || '',
    audioNotes: item.audioNotes || '',
    pendingChanges: item.pendingChanges || '',
    changeStatus: item.changeStatus || 'NONE',
    mediaUrls,
  };
}

async function executeTool(name: string, args: Record<string, any> = {}) {
  switch (name) {
    case 'list_brands': {
      const brands = await prisma.brand.findMany({ orderBy: { createdAt: 'asc' } });
      return {
        brands: brands.map((b) => ({
          id: b.id,
          slug: b.slug,
          name: b.name,
          handle: b.handle,
          notionUrl: b.notionUrl,
          brandLanguage: b.brandLanguage || '',
          instagramConnected: b.instagramConnected,
        })),
      };
    }

    case 'get_brand_language': {
      const brand = await findBrand(String(args.brandSlug || ''));
      if (!brand) throw new Error(`Brand not found: ${args.brandSlug}`);
      return {
        brand: brand.name,
        slug: brand.slug,
        handle: brand.handle,
        brandLanguage: brand.brandLanguage || '',
      };
    }

    case 'update_brand_language': {
      const brand = await findBrand(String(args.brandSlug || ''));
      if (!brand) throw new Error(`Brand not found: ${args.brandSlug}`);
      const updated = await prisma.brand.update({
        where: { id: brand.id },
        data: { brandLanguage: String(args.brandLanguage ?? '') },
      });
      return {
        success: true,
        brand: updated.name,
        slug: updated.slug,
        brandLanguage: updated.brandLanguage,
      };
    }

    case 'list_posts': {
      const where: any = {};
      if (args.brandSlug) {
        const brand = await findBrand(String(args.brandSlug));
        if (!brand) throw new Error(`Brand not found: ${args.brandSlug}`);
        where.brandId = brand.id;
      }
      if (args.date) where.plannedDate = String(args.date);
      if (args.changeStatus) where.changeStatus = String(args.changeStatus);
      const take = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      const items = await prisma.contentItem.findMany({
        where,
        include: { brand: true },
        orderBy: [{ plannedDate: 'asc' }, { createdAt: 'asc' }],
        take,
      });
      return { posts: items.map(formatPost) };
    }

    case 'get_post': {
      if (args.contentItemId) {
        const item = await prisma.contentItem.findUnique({
          where: { id: String(args.contentItemId) },
          include: { brand: true },
        });
        if (!item) throw new Error(`Post not found: ${args.contentItemId}`);
        return { post: formatPost(item) };
      }
      if (args.brandSlug && args.date) {
        const brand = await findBrand(String(args.brandSlug));
        if (!brand) throw new Error(`Brand not found: ${args.brandSlug}`);
        const items = await prisma.contentItem.findMany({
          where: { brandId: brand.id, plannedDate: String(args.date) },
          include: { brand: true },
          orderBy: { createdAt: 'asc' },
        });
        return { posts: items.map(formatPost) };
      }
      throw new Error('Provide either contentItemId OR both brandSlug and date.');
    }

    case 'update_post_caption': {
      const id = String(args.contentItemId || '');
      if (!id) throw new Error('contentItemId is required');
      const data: any = { captionDraft: String(args.caption ?? '') };
      if (args.captionCta !== undefined) data.captionCta = String(args.captionCta);
      if (args.chatgptUrl !== undefined) data.chatgptUrl = String(args.chatgptUrl);
      const updated = await prisma.contentItem.update({
        where: { id },
        data,
        include: { brand: true },
      });
      return { success: true, post: formatPost(updated) };
    }

    case 'update_post_changes': {
      const id = String(args.contentItemId || '');
      if (!id) throw new Error('contentItemId is required');
      const data: any = { changeStatus: String(args.changeStatus) };
      if (args.pendingChanges !== undefined) {
        data.pendingChanges = String(args.pendingChanges);
      }
      const updated = await prisma.contentItem.update({
        where: { id },
        data,
        include: { brand: true },
      });
      return { success: true, post: formatPost(updated) };
    }

    case 'update_post_audio': {
      const id = String(args.contentItemId || '');
      if (!id) throw new Error('contentItemId is required');
      const data: any = { audioUrl: String(args.audioUrl ?? '') };
      if (args.audioNotes !== undefined) data.audioNotes = String(args.audioNotes);
      const updated = await prisma.contentItem.update({
        where: { id },
        data,
        include: { brand: true },
      });
      return { success: true, post: formatPost(updated) };
    }

    case 'update_post_details': {
      const id = String(args.contentItemId || '');
      if (!id) throw new Error('contentItemId is required');
      const data: any = {};
      if (args.title !== undefined) data.title = String(args.title);
      if (args.caption !== undefined) data.captionDraft = String(args.caption);
      if (args.chatgptUrl !== undefined) data.chatgptUrl = String(args.chatgptUrl);
      if (args.audioUrl !== undefined) data.audioUrl = String(args.audioUrl);
      if (args.audioNotes !== undefined) data.audioNotes = String(args.audioNotes);
      if (args.pendingChanges !== undefined) data.pendingChanges = String(args.pendingChanges);
      if (args.changeStatus !== undefined) data.changeStatus = String(args.changeStatus);
      const updated = await prisma.contentItem.update({
        where: { id },
        data,
        include: { brand: true },
      });
      return { success: true, post: formatPost(updated) };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

async function handleJsonRpcMessage(msg: any): Promise<any | null> {
  if (!msg || typeof msg !== 'object') {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid Request' },
    };
  }

  const { id, method, params } = msg;

  // Notifications have no id and expect no JSON-RPC response body
  if (id === undefined || id === null) {
    return null;
  }

  try {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2025-03-26',
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'nouskun-social-organiser',
            version: '1.0.0',
          },
          instructions:
            'Use these tools to read client brand language guides, fetch scheduled Instagram posts, update post captions directly, track pending changes / changes updated badges on the calendar, and save audio links.',
        },
      };
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      };
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      try {
        const output = await executeTool(toolName, toolArgs);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
            isError: false,
          },
        };
      } catch (toolErr: any) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: `Error: ${toolErr.message || 'Tool execution failed'}` }],
            isError: true,
          },
        };
      }
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  } catch (err: any) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err.message || 'Internal error' },
    };
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const accept = request.headers.get('accept') || '';
  if (accept.includes('text/event-stream')) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(': connected to nouskun-social-organiser MCP\n\n'));
      },
    });
    return new NextResponse(stream, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  }

  return NextResponse.json(
    {
      name: 'nouskun-social-organiser',
      version: '1.0.0',
      transport: 'streamable-http',
      protocolVersion: '2025-03-26',
      auth: 'Bearer token (Authorization header) or ?token=<mcpApiKey>',
      tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    },
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  const authorized = await authorizeRequest(request);
  if (!authorized) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32001,
          message:
            'Unauthorized MCP request. Copy the MCP Bearer token or tokenized URL from Settings -> AI Assistant & ChatGPT MCP.',
        },
      },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON' },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const sessionId =
    request.headers.get('mcp-session-id') || crypto.randomUUID();
  const responseHeaders = {
    ...CORS_HEADERS,
    'Mcp-Session-Id': sessionId,
  };

  if (Array.isArray(body)) {
    const responses = (await Promise.all(body.map(handleJsonRpcMessage))).filter(Boolean);
    if (responses.length === 0) {
      return new NextResponse(null, { status: 202, headers: responseHeaders });
    }
    return NextResponse.json(responses, { status: 200, headers: responseHeaders });
  }

  const response = await handleJsonRpcMessage(body);
  if (!response) {
    return new NextResponse(null, { status: 202, headers: responseHeaders });
  }

  return NextResponse.json(response, { status: 200, headers: responseHeaders });
}

export async function DELETE() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}
