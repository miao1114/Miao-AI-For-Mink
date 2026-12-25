import { after, NextResponse } from 'next/server';
import { getMessages, getOrCreateConversation } from '@/lib/db';
import { finalizePreviousDay, ensureBaseMemories } from '@/lib/memory';
import { getMiaoChatDate } from '@/lib/time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const chatDate = getMiaoChatDate(new Date());
    await ensureBaseMemories();
    const { conversation, created } = await getOrCreateConversation(chatDate);
    if (created) {
      after(async () => {
        await finalizePreviousDay(chatDate);
      });
    }
    const messages = await getMessages(conversation.id);
    return NextResponse.json({ chatDate, messages });
  } catch (err) {
    console.error('[GET /api/chat/today]', err);
    return NextResponse.json({ error: 'Không tải được cuộc trò chuyện hôm nay.' }, { status: 500 });
  }
}
