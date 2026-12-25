import { NextRequest, NextResponse } from 'next/server';
import { getConversationByDate, getMessages } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ date: string }> }
) {
  const { date } = await context.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Ngày không hợp lệ.' }, { status: 400 });
  }

  try {
    const conv = await getConversationByDate(date);
    if (!conv) {
      return NextResponse.json({ error: 'Không tìm thấy cuộc trò chuyện.' }, { status: 404 });
    }
    const messages = await getMessages(conv.id);
    return NextResponse.json({
      chatDate: conv.chat_date,
      summary: conv.summary,
      messages,
    });
  } catch (err) {
    console.error('[GET /api/conversations/[date]]', err);
    return NextResponse.json({ error: 'Không tải được cuộc trò chuyện.' }, { status: 500 });
  }
}
