import { after, NextRequest, NextResponse } from 'next/server';
import { getAI, getChatModel, mergeConsecutive } from '@/lib/ai';
import { sanitizeAssistant } from '@/lib/bubbles';
import { STREAM_ERROR_MARKER } from '@/lib/constants';
import {
  getMemories,
  getMessages,
  getOrCreateConversation,
  getPreviousSummary,
  getProfile,
  insertMessage,
  updateProfile,
} from '@/lib/db';
import { ensureBaseMemories, finalizePreviousDay, runBackgroundMemory } from '@/lib/memory';
import { buildSystemPrompt } from '@/lib/prompts';
import { getMiaoChatDate } from '@/lib/time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let messageText = '';
  try {
    const body = (await req.json()) as { message?: unknown };
    messageText = typeof body.message === 'string' ? body.message.trim() : '';
  } catch {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  }

  if (!messageText || messageText.length > 2000) {
    return NextResponse.json(
      { error: 'Tin nhắn phải từ 1 đến 2000 ký tự.' },
      { status: 400 }
    );
  }

  const now = new Date();
  const chatDate = getMiaoChatDate(now);

  try {
    const { conversation, created } = await getOrCreateConversation(chatDate);
    await ensureBaseMemories();
    const [profile, memories, history, previousSummary] = await Promise.all([
      getProfile(),
      getMemories(),
      getMessages(conversation.id, 40),
      getPreviousSummary(chatDate),
    ]);

    await Promise.all([
      insertMessage({
        conversation_id: conversation.id,
        role: 'user',
        content: messageText,
        is_proactive: false,
      }),
      updateProfile({
        last_user_active_at: now.toISOString(),
      }),
    ]);

    const systemPrompt = buildSystemPrompt({
      profile,
      memories,
      previousSummary,
      todaySummary: conversation.summary,
      now,
    });

    const turns = mergeConsecutive([
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: messageText },
    ]);

    const stream = await getAI().chat.completions.create({
      model: getChatModel(),
      messages: [{ role: 'system', content: systemPrompt }, ...turns],
      stream: true,
      temperature: 0.9,
      max_tokens: 800,
    });

    let resolveDone!: (finalText: string) => void;
    const donePromise = new Promise<string>((resolve) => {
      resolveDone = resolve;
    });

    after(async () => {
      const assistantText = await donePromise;
      if (assistantText) {
        await runBackgroundMemory({
          conversationId: conversation.id,
          userText: messageText,
          assistantText,
        });
      }
      if (created) {
        await finalizePreviousDay(chatDate);
      }
    });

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
              console.warn('[POST /api/chat] response truncated by max_tokens');
            }
            const delta = chunk.choices[0]?.delta?.content;
            if (delta) {
              full += delta;
              safeEnqueue(delta);
            }
          }

          const final = sanitizeAssistant(full);
          if (final) {
            await insertMessage({
              conversation_id: conversation.id,
              role: 'assistant',
              content: final,
              is_proactive: false,
            });
          }
          resolveDone(final);
        } catch (err) {
          console.error('[POST /api/chat stream error]', err);
          const partial = sanitizeAssistant(full);
          if (partial) {
            await insertMessage({
              conversation_id: conversation.id,
              role: 'assistant',
              content: partial,
              is_proactive: false,
            }).catch(() => {});
          }
          safeEnqueue(STREAM_ERROR_MARKER);
          resolveDone(partial);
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
    console.error('[POST /api/chat]', err);
    return NextResponse.json(
      { error: 'Miao đang bận chút xíu, em thử lại nhé.' },
      { status: 500 }
    );
  }
}
