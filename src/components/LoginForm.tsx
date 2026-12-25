'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart, Loader2, Lock } from 'lucide-react';

export function LoginForm() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || 'Mã truy cập chưa đúng rồi em ơi.');
        setShake(true);
        setTimeout(() => setShake(false), 360);
        return;
      }

      router.replace('/');
      router.refresh();
    } catch {
      setError('Không kết nối được máy chủ. Em thử lại nhé.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 py-10 bg-gradient-to-b from-cream via-pink-50/40 to-purple-50/40">
      <div
        className={`w-full max-w-[340px] rounded-[28px] bg-white/85 backdrop-blur-md border border-pink-100 shadow-[0_12px_40px_rgba(249,168,212,0.22)] p-7 text-center ${
          shake ? 'animate-shake' : ''
        }`}
      >
        <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-gradient-to-br from-blush to-lavender flex items-center justify-center shadow-md relative">
          <Heart className="w-7 h-7 text-white fill-white/90" />
          <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white border border-pink-100 flex items-center justify-center shadow-sm">
            <Lock className="w-3 h-3 text-pink-400" />
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-ink">Miao AI</h1>
        <p className="text-sm text-ink/60 mt-1.5">Nhập mã để gặp anh ấy</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <input
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Mã truy cập bí mật..."
            autoComplete="current-password"
            autoFocus
            className="w-full rounded-2xl border border-pink-200 bg-cream/60 px-4 py-3 text-center text-ink placeholder:text-ink/35 focus:outline-none focus:ring-2 focus:ring-pink-200 transition"
          />

          {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

          <button
            type="submit"
            disabled={loading || !code.trim()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F472B6] to-[#A78BFA] py-3 text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Mở khóa</span>
          </button>
        </form>
      </div>
    </main>
  );
}
