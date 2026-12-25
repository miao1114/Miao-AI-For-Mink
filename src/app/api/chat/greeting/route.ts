import { after, NextResponse } from 'next/server';
import { getAI, getChatModel } from '@/lib/ai';
import { sanitizeAssistant } from '@/lib/bubbles';
import { STREAM_ERROR_MARKER } from '@/lib/constants';
import { getProfile } from '@/lib/db';
import {
  abortGreeting,
  buildGreetingMessages,
  finalizeGreeting,
  getOrCreateTodayConversation,
  prepareGreeting,
} from '@/lib/greeting';
import { finalizePreviousDay } from '@/lib/memory';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST() {
  const now = new Date();

  try {
    const { conversation, created, chatDate } = await getOrCreateTodayConversation(now);
    if (created) {
      after(async () => {
        await finalizePreviousDay(chatDate);
      });
    }

    const profile = await getProfile();
    if (!profile.onboarding_completed) {
      return NextResponse.json({ status: 'onboarding_pending' }, { status: 409 });
    }

    const prep = await prepareGreeting(conversation.id, now);
    if (!prep.ok) {
      return NextResponse.json({ status: prep.reason });
    }

    let stream;
    try {
      const messages = await buildGreetingMessages(conversation, chatDate, now);
      stream = await getAI().chat.completions.create({
        model: getChatModel(),
        messages,
        stream: true,
        temperature: 0.95,
        max_tokens: 800,
      });
    } catch (err) {
      console.error('[POST /api/chat/greeting] AI create failed:', err);
      await abortGreeting(conversation.id);
      return NextResponse.json({ status: 'error' }, { status: 500 });
    }

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        let full = '';
        let clientClosed = false;
        const safeEnqueue = (chunk: string) => {
          if (clientClosed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            clientClosed = true;
          }
        };

        try {
          for await (const chunk of stream) {
            if (chunk.choices[0]?.finish_reason === 'length') {
              console.warn('[POST /api/chat/greeting] response truncated by max_tokens');
            }
            const delta = chunk.choices[0]?.delta?.content;
            if (delta) {
              full += delta;
              safeEnqueue(delta);
            }
          }

          const saved = await finalizeGreeting(conversation.id, full, { markProactive: true });
          if (!saved && !sanitizeAssistant(full)) {
            safeEnqueue(STREAM_ERROR_MARKER);
          }
        } catch (err) {
          console.error('[POST /api/chat/greeting stream error]', err);
          if (sanitizeAssistant(full)) {
            await finalizeGreeting(conversation.id, full, { markProactive: true }).catch(() => {});
          } else {
            await abortGreeting(conversation.id);
          }
          safeEnqueue(STREAM_ERROR_MARKER);
        } finally {
          if (!clientClosed) {
            try {
              controller.close();
            } catch {
              // ignore already closed
            }
          }
        }
      },
    });

    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (err) {
    console.error('[POST /api/chat/greeting]', err);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
