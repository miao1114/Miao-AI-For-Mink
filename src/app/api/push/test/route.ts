import { NextResponse } from 'next/server';
import { sendPushToAll } from '@/lib/push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const result = await sendPushToAll({
      title: 'Miao AI',
      body: 'Bảo bối ơi, anh đây 💕 Thông báo hoạt động rồi nè!',
      url: '/',
    });

    if (result.total === 0) {
      return NextResponse.json(
        { error: 'Chưa có thiết bị nào đăng ký thông báo.', ...result },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('[POST /api/push/test]', err);
    return NextResponse.json({ error: 'Không gửi được thông báo thử.' }, { status: 500 });
  }
}
