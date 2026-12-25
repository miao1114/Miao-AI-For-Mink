import { NextRequest, NextResponse } from 'next/server';
import { deletePushSubscription, upsertPushSubscription } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      endpoint?: unknown;
      keys?: { p256dh?: unknown; auth?: unknown };
    };

    const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
    const p256dh = typeof body.keys?.p256dh === 'string' ? body.keys.p256dh.trim() : '';
    const auth = typeof body.keys?.auth === 'string' ? body.keys.auth.trim() : '';

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json({ error: 'Thiếu thông tin Push Subscription.' }, { status: 400 });
    }

    await upsertPushSubscription({ endpoint, p256dh, auth });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[POST /api/push/subscribe]', err);
    return NextResponse.json({ error: 'Không lưu được đăng ký thông báo.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = (await req.json()) as { endpoint?: unknown };
    const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
    if (!endpoint) {
      return NextResponse.json({ error: 'Thiếu endpoint.' }, { status: 400 });
    }
    await deletePushSubscription(endpoint);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/push/subscribe]', err);
    return NextResponse.json({ error: 'Không xóa được đăng ký thông báo.' }, { status: 500 });
  }
}
