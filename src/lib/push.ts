import webpush from 'web-push';
import { deletePushSubscription, listPushSubscriptions } from './db';

let configured = false;

function ensureVapid(): boolean {
  if (configured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:miao@example.com';

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
  return true;
}

export async function sendPushToAll(payload: {
  title: string;
  body: string;
  url?: string;
}): Promise<{ sent: number; failed: number; removed: number; total: number }> {
  const subs = await listPushSubscriptions();
  if (subs.length === 0) {
    return { sent: 0, failed: 0, removed: 0, total: 0 };
  }

  if (!ensureVapid()) {
    throw new Error('Missing VAPID keys (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)');
  }

  const bodyStr = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
  });

  const results = await Promise.allSettled(
    subs.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        },
        bodyStr,
        { TTL: 86400, urgency: 'high' }
      )
    )
  );

  let sent = 0;
  let failed = 0;
  let removed = 0;

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.status === 'fulfilled') {
      sent++;
    } else {
      const statusCode = (r.reason as { statusCode?: number } | undefined)?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        removed++;
        await deletePushSubscription(subs[i].endpoint).catch(() => {});
      } else {
        failed++;
        console.error('[push] send error:', r.reason);
      }
    }
  }

  return { sent, failed, removed, total: subs.length };
}
