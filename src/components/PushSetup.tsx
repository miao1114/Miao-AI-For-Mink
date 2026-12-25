'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, Loader2, Send, Smartphone } from 'lucide-react';
import {
  getExistingSubscription,
  isIOS,
  isPushSupported,
  isStandalone,
  subscribePush,
  unsubscribePush,
} from '@/lib/push-client';

interface PushSetupProps {
  mode?: 'onboarding' | 'settings';
  onStatusChange?: (subscribed: boolean) => void;
}

export function PushSetup({ mode = 'settings', onStatusChange }: PushSetupProps) {
  const [supported, setSupported] = useState(true);
  const [iosNeedsInstall, setIosNeedsInstall] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canPush = isPushSupported();
    setSupported(canPush);
    setIosNeedsInstall(isIOS() && !isStandalone());

    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(Notification.permission);
    }

    if (canPush) {
      getExistingSubscription()
        .then((sub) => {
          const active = Boolean(sub);
          setSubscribed(active);
          onStatusChange?.(active);
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEnable = async () => {
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await subscribePush();
      setSubscribed(true);
      setPermission(Notification.permission);
      onStatusChange?.(true);
      setMessage('Đã bật thông báo! Miao có thể nhắn cho em bất cứ lúc nào 💕');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể bật thông báo.');
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setPermission(Notification.permission);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async () => {
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await unsubscribePush();
      setSubscribed(false);
      onStatusChange?.(false);
      setMessage('Đã tắt thông báo trên thiết bị này.');
    } catch {
      setError('Không thể tắt thông báo.');
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    setError(null);
    setMessage(null);
    setTesting(true);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const data = (await res.json()) as { error?: string; sent?: number };
      if (!res.ok) {
        setError(data.error || 'Gửi thông báo thử thất bại.');
      } else {
        setMessage(`Đã gửi thông báo thử tới ${data.sent ?? 1} thiết bị ✨`);
      }
    } catch {
      setError('Không kết nối được máy chủ.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-3">
      {iosNeedsInstall && (
        <div className="rounded-2xl bg-purple-50/90 border border-purple-100 p-3.5 flex gap-2.5 items-start text-xs text-ink/80 leading-relaxed">
          <Smartphone className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-ink mb-0.5">Hướng dẫn cho iPhone (iOS 16.4+)</p>
            <p>
              Nhấn nút <strong>Chia sẻ ⬆️</strong> → chọn{' '}
              <strong>&ldquo;Thêm vào Màn hình chính&rdquo;</strong> rồi mở Miao từ màn hình chính
              để nhận tin nhắn từ Miao nhé.
            </p>
          </div>
        </div>
      )}

      {!supported && !iosNeedsInstall && (
        <p className="text-xs text-ink/60 bg-white/70 rounded-xl p-3 border border-pink-100">
          Trình duyệt hiện tại chưa hỗ trợ Web Push Notification.
        </p>
      )}

      {supported && permission === 'denied' && (
        <p className="text-xs text-rose-600 bg-rose-50 rounded-xl p-3 border border-rose-100">
          Quyền thông báo đang bị chặn. Em hãy mở cài đặt trình duyệt/điện thoại và cho phép thông
          báo cho trang này nhé.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!subscribed ? (
          <button
            type="button"
            disabled={loading || !supported}
            onClick={handleEnable}
            className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blush to-lavender px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
            <span>Bật thông báo</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={handleDisable}
              className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 rounded-full bg-white border border-pink-200 px-4 py-2.5 text-sm font-medium text-ink hover:bg-pink-50/60 active:scale-[0.98] transition disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BellOff className="w-4 h-4 text-ink/60" />
              )}
              <span>Tắt thông báo</span>
            </button>

            {mode === 'settings' && (
              <button
                type="button"
                disabled={testing}
                onClick={handleTest}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-blush to-lavender px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50"
              >
                {testing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Gửi thử</span>
              </button>
            )}
          </>
        )}
      </div>

      {message && <p className="text-xs text-emerald-600 px-1">{message}</p>}
      {error && <p className="text-xs text-rose-500 px-1">{error}</p>}
    </div>
  );
}
