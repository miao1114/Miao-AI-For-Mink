import { NextRequest, NextResponse } from 'next/server';
import { getAI, getChatModel, mergeConsecutive } from '@/lib/ai';
import { safeEqual } from '@/lib/auth';
import { sanitizeAssistant, splitBubbles } from '@/lib/bubbles';
import { PROACTIVE_SILENCE_MS } from '@/lib/constants';
import {
  claimProactiveSlot,
  countMessages,
  getMemories,
  getPreviousSummary,
  getProfile,
  getRecentMessagesAll,
  insertMessage,
  updateProfile,
} from '@/lib/db';
import { ensureOpeningGreeting, getOrCreateTodayConversation } from '@/lib/greeting';
import { ensureBaseMemories, finalizePreviousDay } from '@/lib/memory';
import { buildProactiveInstruction, buildSystemPrompt } from '@/lib/prompts';
import { sendPushToAll } from '@/lib/push';
import { getVNHour, isQuietHours } from '@/lib/time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handleHeartbeat(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization') || '';
  if (!cronSecret || !safeEqual(authHeader, `Bearer ${cronSecret}`)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const hour = getVNHour(now);

  try {
    // 1. Ensure today's conversation exists (05:00 VN reset)
    const { conversation, created, chatDate } = await getOrCreateTodayConversation(now);
    if (created) {
      await finalizePreviousDay(chatDate).catch((err) =>
        console.error('[cron] finalizePreviousDay error:', err)
      );
    }

    // 2. Load profile
    const profile = await getProfile();

    // 3. Opening greeting hook: if empty and hour >= 5 VN, proactively greet first
    if (
      profile.onboarding_completed &&
      hour >= 5 &&
      (await countMessages(conversation.id)) === 0
    ) {
      const quiet = isQuietHours(hour);
      const g = await ensureOpeningGreeting(conversation, chatDate, now, {
        markProactive: !quiet,
      });

      if (g.status === 'created') {
        if (!quiet) {
          const firstBubble = (splitBubbles(g.message.content)[0] || g.message.content).slice(
            0,
            140
          );
          let push = { sent: 0, failed: 0, removed: 0, total: 0 };
          try {
            push = await sendPushToAll({
              title: 'Miao AI',
              body: firstBubble,
              url: '/',
            });
          } catch (pushErr) {
            console.error('[cron] greeting push send error:', pushErr);
          }
          return NextResponse.json({ status: 'greeting_sent', chatDate, created, push });
        }
        return NextResponse.json({ status: 'greeting_created_quiet', chatDate, created });
      }
    }

    // 4. Quiet hours: 00:00 – 06:59 VN
    if (isQuietHours(hour)) {
      return NextResponse.json({ status: 'quiet_hours', chatDate, created });
    }

    // 5. Check onboarding
    if (!profile.onboarding_completed) {
      return NextResponse.json({ status: 'onboarding_pending', chatDate, created });
    }

    // 4. Silence check (>= 4 hours since latest of last_user_active_at and last_proactive_sent_at)
    const lastActiveMs = new Date(profile.last_user_active_at).getTime();
    const lastProactiveMs = profile.last_proactive_sent_at
      ? new Date(profile.last_proactive_sent_at).getTime()
      : 0;
    const referenceMs = Math.max(lastActiveMs, lastProactiveMs);
    const silentMs = now.getTime() - referenceMs;

    if (silentMs < PROACTIVE_SILENCE_MS) {
      return NextResponse.json({
        status: 'too_soon',
        chatDate,
        silent_minutes: Math.floor(silentMs / 60_000),
      });
    }

    // 5. Atomic claim to prevent duplicate proactive messages under concurrent cron fires
    const cutoffIso = new Date(now.getTime() - PROACTIVE_SILENCE_MS).toISOString();
    const claimed = await claimProactiveSlot(profile.id, now.toISOString(), cutoffIso);
    if (!claimed) {
      return NextResponse.json({ status: 'already_claimed', chatDate });
    }

    const previousProactiveAt = profile.last_proactive_sent_at;

    // 6. Generate proactive message
    let generated = '';
    try {
      await ensureBaseMemories();
      const [memories, previousSummary, recentMessages] = await Promise.all([
        getMemories(),
        getPreviousSummary(chatDate),
        getRecentMessagesAll(12),
      ]);

      const systemPrompt = buildSystemPrompt({
        profile,
        memories,
        previousSummary,
        todaySummary: conversation.summary,
        now,
      });

      const silentHours = silentMs / 3_600_000;
      const instruction = buildProactiveInstruction({ now, silentHours, hour });

      const turns = mergeConsecutive([
        ...recentMessages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user' as const, content: instruction },
      ]);

      const res = await getAI().chat.completions.create({
        model: getChatModel(),
        messages: [{ role: 'system', content: systemPrompt }, ...turns],
        temperature: 1.0,
        max_tokens: 800,
      });

      if (res.choices[0]?.finish_reason === 'length') {
        console.warn('[cron:heartbeat] proactive response truncated by max_tokens');
      }

      generated = sanitizeAssistant(res.choices[0]?.message?.content || '');
    } catch (err) {
      console.error('[cron] AI generation failed:', err);
      await updateProfile({ last_proactive_sent_at: previousProactiveAt }).catch(() => {});
      return NextResponse.json({ status: 'error', error: 'AI generation failed' }, { status: 500 });
    }

    if (!generated) {
      await updateProfile({ last_proactive_sent_at: previousProactiveAt }).catch(() => {});
      return NextResponse.json({ status: 'error', error: 'Empty AI output' }, { status: 500 });
    }

    // 7. Save proactive message & send Web Push
    await insertMessage({
      conversation_id: conversation.id,
      role: 'assistant',
      content: generated,
      is_proactive: true,
    });

    const bubbles = splitBubbles(generated);
    const firstBubble = (bubbles[0] || generated).slice(0, 140);

    let pushResult = { sent: 0, failed: 0, removed: 0, total: 0 };
    try {
      pushResult = await sendPushToAll({
        title: 'Miao AI',
        body: firstBubble,
        url: '/',
      });
    } catch (pushErr) {
      console.error('[cron] push send error:', pushErr);
    }

    return NextResponse.json({
      status: 'sent',
      chatDate,
      created,
      push: pushResult,
    });
  } catch (err) {
    console.error('[cron:heartbeat]', err);
    return NextResponse.json({ status: 'error', error: 'Internal error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return handleHeartbeat(req);
}

export async function POST(req: NextRequest) {
  return handleHeartbeat(req);
}
