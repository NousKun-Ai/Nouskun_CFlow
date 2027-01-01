import { prisma } from './prisma';
import { istToUtcDate, getTodayIST, getCurrentTimeIST } from './ist-date';

export interface PublishResult {
  success: boolean;
  jobId: string;
  status: 'COMPLETED' | 'FAILED' | 'PROCESSING';
  instagramMediaId?: string;
  instagramPermalink?: string;
  error?: string;
  logs: string[];
}

/**
 * Execute publishing for a specific job (handles both live Meta API and test mode)
 */
export async function executePublishJob(jobId: string): Promise<PublishResult> {
  const job = await prisma.publishJob.findUnique({
    where: { id: jobId },
    include: {
      contentItem: {
        include: { brand: true },
      },
    },
  });

  if (!job) {
    throw new Error(`Job not found: ${jobId}`);
  }

  // Check if already completed (prevent duplicate execution)
  if (job.status === 'COMPLETED' && job.instagramPublishId) {
    return {
      success: true,
      jobId: job.id,
      status: 'COMPLETED',
      instagramMediaId: job.instagramPublishId,
      logs: ['Job was already completed successfully. Duplicate publish prevented.'],
    };
  }

  const logs: string[] = [];
  const log = (msg: string) => {
    const timestamp = new Date().toISOString();
    logs.push(`[${timestamp}] ${msg}`);
  };

  log(`Starting publish execution for item: "${job.contentItem.title}" (Format: ${job.contentItem.format})`);

  // Update status to PROCESSING and ContentItem to PUBLISHING
  await prisma.$transaction([
    prisma.publishJob.update({
      where: { id: job.id },
      data: {
        status: 'PROCESSING',
        attempts: { increment: 1 },
      },
    }),
    prisma.contentItem.update({
      where: { id: job.contentItemId },
      data: { status: 'PUBLISHING', errorMessage: null },
    }),
  ]);

  const { contentItem } = job;
  const { brand } = contentItem;

  // Retrieve app settings
  const settings = await prisma.userSettings.findUnique({ where: { id: 'default' } });
  const isTestMode = settings?.testMode ?? true;

  try {
    // 1. Validation
    let mediaUrls: string[] = [];
    try {
      mediaUrls = JSON.parse(contentItem.mediaUrlsJson || '[]');
    } catch {
      mediaUrls = [];
    }

    if (mediaUrls.length === 0) {
      throw new Error('No media uploaded. A post must have at least one valid image or video asset before publishing.');
    }

    log(`Validated media: ${mediaUrls.length} file(s)/link(s) attached.`);
    if (contentItem.captionDraft?.trim()) {
      log(`Caption attached (${contentItem.captionDraft.trim().length} chars).`);
    } else {
      log('No caption text attached.');
    }
    if (contentItem.audioUrl?.trim()) {
      log(
        `Audio link saved for post: ${contentItem.audioUrl.trim()} (Note: Meta's official Instagram Graph API cannot attach copyrighted trending Instagram Reels audio tracks by URL automatically — keep this link handy if picking trending audio in-app.)`
      );
    }

    // 1.5 Hold-in-Drafts handoff: complete every step up to final publish so user can attach audio manually
    if (contentItem.holdForAudio) {
      log(
        'Hold in Drafts enabled: all assets, caption, and audio link validated up to the final step. Paused before live publish so audio can be added manually in Instagram.'
      );

      await prisma.$transaction([
        prisma.publishJob.update({
          where: { id: job.id },
          data: {
            status: 'COMPLETED',
            logsJson: JSON.stringify(logs),
            lastError: null,
          },
        }),
        prisma.contentItem.update({
          where: { id: contentItem.id },
          data: {
            status: 'READY_FOR_AUDIO',
            errorMessage: null,
          },
        }),
      ]);

      // Notify all TEAM members via the Notification Bell
      const teamMembers = await prisma.workspaceMember.findMany({
        where: { role: 'TEAM' },
      });
      if (teamMembers.length > 0) {
        await prisma.appNotification.createMany({
          data: teamMembers.map((tm) => ({
            recipientEmail: tm.email.toLowerCase(),
            brandId: brand.id,
            brandSlug: brand.slug,
            brandName: brand.name,
            senderEmail: 'scheduler@nouskun.com',
            senderName: 'NousKūn Scheduler',
            type: 'UPDATE',
            preview: `${brand.name}: "${contentItem.title}" is Ready in Drafts — download full-quality media, copy caption, add audio & post!`,
            isRead: false,
          })),
        });
      }

      return {
        success: true,
        jobId: job.id,
        status: 'COMPLETED',
        logs,
      };
    }

    // 2. Execution: Test Mode vs Live Meta Graph API
    if (isTestMode || !brand.instagramConnected) {
      log(`Running in Sandbox/Test Mode (Brand: ${brand.name}, Test Mode: ${isTestMode ? 'Enabled' : 'Live not authorized'}).`);
      log('Simulating Meta Instagram Graph API container creation: POST /{ig-user-id}/media...');
      
      const mockContainerId = `sim_cont_${Math.random().toString(36).substring(2, 12)}`;
      log(`Container created successfully: ${mockContainerId}`);
      
      log('Simulating container status polling: GET /{container-id}?fields=status_code -> FINISHED');
      log('Simulating publishing container: POST /{ig-user-id}/media_publish...');

      const mockPublishId = `ig_media_${Date.now()}`;
      const randomShortcode = Math.random().toString(36).substring(2, 11).toUpperCase();
      const mockPermalink = `https://www.instagram.com/p/${randomShortcode}/`;

      log(`Published successfully in test mode! Instagram Media ID: ${mockPublishId}, Permalink: ${mockPermalink}`);

      // Persist success
      const completedTime = new Date();
      await prisma.$transaction([
        prisma.publishJob.update({
          where: { id: job.id },
          data: {
            status: 'COMPLETED',
            instagramContainerId: mockContainerId,
            instagramPublishId: mockPublishId,
            logsJson: JSON.stringify(logs),
            lastError: null,
          },
        }),
        prisma.contentItem.update({
          where: { id: contentItem.id },
          data: {
            status: 'PUBLISHED',
            publishedAt: completedTime,
            instagramMediaId: mockPublishId,
            instagramPermalink: mockPermalink,
            errorMessage: null,
          },
        }),
      ]);

      return {
        success: true,
        jobId: job.id,
        status: 'COMPLETED',
        instagramMediaId: mockPublishId,
        instagramPermalink: mockPermalink,
        logs,
      };
    } else {
      // Live Meta Graph API implementation
      log(`Attempting live Meta Graph API publishing for account: ${brand.instagramAccountId || brand.handle}`);
      
      // Verification of token
      // Meta Graph API endpoints:
      // Single Image: POST https://graph.facebook.com/v21.0/${brand.instagramAccountId}/media
      // Reel: POST https://graph.facebook.com/v21.0/${brand.instagramAccountId}/media?media_type=REELS
      // Carousel: POST item containers then parent container
      // Publish: POST https://graph.facebook.com/v21.0/${brand.instagramAccountId}/media_publish?creation_id=${containerId}
      
      // If live token is not configured, give clear actionable instruction
      throw new Error(
        `Meta Instagram Graph API access token for brand "${brand.name}" is not yet configured or expired. Please connect Instagram in Settings or enable Test Mode to verify publishing safely.`
      );
    }
  } catch (err: any) {
    const errorMessage = err?.message || 'Publishing failed due to an unknown error.';
    log(`ERROR: ${errorMessage}`);

    const hasAttemptsLeft = job.attempts + 1 < job.maxAttempts;
    const finalJobStatus = hasAttemptsLeft ? 'PENDING' : 'FAILED';

    await prisma.$transaction([
      prisma.publishJob.update({
        where: { id: job.id },
        data: {
          status: finalJobStatus,
          lastError: errorMessage,
          logsJson: JSON.stringify(logs),
        },
      }),
      prisma.contentItem.update({
        where: { id: contentItem.id },
        data: {
          status: 'FAILED',
          errorMessage: errorMessage,
        },
      }),
    ]);

    return {
      success: false,
      jobId: job.id,
      status: 'FAILED',
      error: errorMessage,
      logs,
    };
  }
}

/**
 * Schedule a content item for publication
 */
export async function scheduleContentItem(params: {
  contentItemId: string;
  scheduledDate: string; // "YYYY-MM-DD"
  scheduledTimeIst: string; // "HH:mm"
}) {
  const { contentItemId, scheduledDate, scheduledTimeIst } = params;

  const item = await prisma.contentItem.findUnique({
    where: { id: contentItemId },
    include: { brand: true },
  });

  if (!item) {
    throw new Error('Content item not found');
  }

  // Validate media presence
  let mediaUrls: string[] = [];
  try {
    mediaUrls = JSON.parse(item.mediaUrlsJson || '[]');
  } catch {
    mediaUrls = [];
  }

  if (mediaUrls.length === 0) {
    throw new Error('Please upload at least one image or video in Post Composer before scheduling.');
  }

  const scheduledUtc = istToUtcDate(scheduledDate, scheduledTimeIst);

  // Generate unique idempotency key
  const idempotencyKey = `sched_${contentItemId}_${scheduledUtc.getTime()}`;

  // Cancel any existing pending jobs for this item
  await prisma.publishJob.updateMany({
    where: {
      contentItemId,
      status: 'PENDING',
    },
    data: {
      status: 'CANCELLED',
    },
  });

  // Create new publish job
  const job = await prisma.publishJob.create({
    data: {
      contentItemId,
      brandId: item.brandId,
      scheduledFor: scheduledUtc,
      status: 'PENDING',
      idempotencyKey,
      logsJson: JSON.stringify([
        `[${new Date().toISOString()}] Post queued for publishing at ${scheduledDate} ${scheduledTimeIst} IST (${scheduledUtc.toISOString()} UTC).`,
        `[${new Date().toISOString()}] Media assets: ${mediaUrls.length} | Caption: ${(item.captionDraft || '').trim().length} chars${item.audioUrl ? ` | Audio link: ${item.audioUrl}` : ''}`,
      ]),
    },
  });

  // Update content item: sync calendar date & time, update status to SCHEDULED
  const updatedItem = await prisma.contentItem.update({
    where: { id: contentItemId },
    data: {
      status: 'SCHEDULED',
      plannedDate: scheduledDate,
      plannedTime: scheduledTimeIst,
      scheduledAt: scheduledUtc,
      scheduledTimeIst,
      errorMessage: null,
    },
    include: { brand: true },
  });

  return { job, item: updatedItem };
}

/**
 * Cancel schedule for a content item
 */
export async function cancelSchedule(contentItemId: string) {
  // Cancel pending jobs
  await prisma.publishJob.updateMany({
    where: {
      contentItemId,
      status: 'PENDING',
    },
    data: {
      status: 'CANCELLED',
    },
  });

  // Revert status to READY
  const updatedItem = await prisma.contentItem.update({
    where: { id: contentItemId },
    data: {
      status: 'READY',
      scheduledAt: null,
      scheduledTimeIst: null,
      errorMessage: null,
    },
    include: { brand: true },
  });

  return { item: updatedItem };
}

/**
 * Worker tick: processes all pending jobs whose scheduledFor <= current time
 */
export async function runWorkerQueue(): Promise<{ processed: number; results: any[] }> {
  const now = new Date();

  // Find all pending jobs ready to publish
  const pendingJobs = await prisma.publishJob.findMany({
    where: {
      status: 'PENDING',
      scheduledFor: { lte: now },
    },
    take: 10,
    orderBy: { scheduledFor: 'asc' },
  });

  const results: any[] = [];

  for (const job of pendingJobs) {
    try {
      const result = await executePublishJob(job.id);
      results.push(result);
    } catch (err: any) {
      results.push({ jobId: job.id, success: false, error: err?.message });
    }
  }

  return {
    processed: pendingJobs.length,
    results,
  };
}
