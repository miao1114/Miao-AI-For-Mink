'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Camera, Heart, Loader2, RotateCcw, Save } from 'lucide-react';
import { BotAvatar } from './BotAvatar';
import { PersonaPicker } from './PersonaPicker';
import { PushSetup } from './PushSetup';
import { NICKNAME_SUGGESTIONS } from '@/lib/constants';
import type { PersonaId, Profile } from '@/lib/types';

interface SettingsClientProps {
  initialProfile: Profile;
  levelInfo: {
    level: number;
    label: string;
    progress: number;
  };
}

async function resizeImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  const minSide = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - minSide) / 2;
  const sy = (bitmap.height - minSide) / 2;
  ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, size, size);
  bitmap.close?.();

  return canvas.toDataURL('image/jpeg', 0.85);
}

export function SettingsClient({ initialProfile, levelInfo }: SettingsClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialProfile.bot_avatar_url);
  const [avatarUrlInput, setAvatarUrlInput] = useState(
    initialProfile.bot_avatar_url && !initialProfile.bot_avatar_url.startsWith('data:')
      ? initialProfile.bot_avatar_url
      : ''
  );
  const [nickname, setNickname] = useState(initialProfile.user_nickname || 'Bảo bối');
  const [personaId, setPersonaId] = useState<PersonaId>(initialProfile.persona_id);
  const [customPrompt, setCustomPrompt] = useState(initialProfile.custom_persona_prompt || '');

  const [saving, setSaving] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const patchProfile = async (key: string, payload: Record<string, unknown>) => {
    setError(null);
    setSaving(key);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        profile?: Profile;
      };
      if (!res.ok) {
        setError(data.error || 'Chưa lưu được thay đổi.');
        return null;
      }
      showToast('Đã lưu ✨');
      return data.profile || null;
    } catch {
      setError('Không kết nối được máy chủ.');
      return null;
    } finally {
      setSaving(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      const updated = await patchProfile('avatar', { bot_avatar_url: dataUrl });
      if (updated) {
        setAvatarUrl(updated.bot_avatar_url);
        setAvatarUrlInput('');
      }
    } catch {
      setError('Không đọc được ảnh này. Em thử chọn ảnh khác nhé.');
    }
  };

  const handleSaveAvatarUrl = async () => {
    const trimmed = avatarUrlInput.trim();
    if (!trimmed) return;
    const updated = await patchProfile('avatar-url', { bot_avatar_url: trimmed });
    if (updated) {
      setAvatarUrl(updated.bot_avatar_url);
    }
  };

  const handleResetAvatar = async () => {
    const updated = await patchProfile('avatar-reset', { bot_avatar_url: null });
    if (updated) {
      setAvatarUrl(null);
      setAvatarUrlInput('');
    }
  };

  const handleSaveNickname = async () => {
    if (!nickname.trim()) return;
    await patchProfile('nickname', { user_nickname: nickname.trim() });
  };

  const handleSavePersona = async () => {
    if (personaId === 'custom' && !customPrompt.trim()) {
      setError('Em hãy viết vài dòng mô tả tính cách cho Miao nhé.');
      return;
    }
    await patchProfile('persona', {
      persona_id: personaId,
      custom_persona_prompt: personaId === 'custom' ? customPrompt.trim() : null,
    });
  };

  const progressPct = Math.round(Math.min(1, Math.max(0, levelInfo.progress)) * 100);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-cream">
      {/* Header */}
      <header className="px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 bg-cream/90 backdrop-blur-md border-b border-pink-100 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            router.push('/');
            router.refresh();
          }}
          className="w-9 h-9 rounded-full hover:bg-pink-100/60 flex items-center justify-center text-ink/75 transition"
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-[15px] font-bold text-ink">Cài đặt</h1>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto overscroll-contain miao-scroll px-4 py-4 space-y-4 pb-[max(env(safe-area-inset-bottom),2rem)]">
        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-100 px-3.5 py-2.5 text-xs text-rose-500 font-medium">
            {error}
          </div>
        )}

        {/* Intimacy subtle indicator */}
        <section className="rounded-2xl bg-white/85 border border-pink-100 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-pink-400 fill-pink-300" />
              <span className="text-sm font-semibold text-ink">Độ thân mật</span>
            </div>
            <span className="text-xs font-medium text-pink-500">
              Cấp {levelInfo.level} · {levelInfo.label}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-pink-100/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F472B6] to-[#A78BFA] transition-all duration-500"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
        </section>

        {/* Avatar section */}
        <section className="rounded-2xl bg-white/85 border border-pink-100 p-4 shadow-sm space-y-3.5">
          <h2 className="text-sm font-semibold text-ink">Ảnh đại diện Miao AI</h2>
          <div className="flex items-center gap-4">
            <BotAvatar src={avatarUrl} size="lg" online />
            <div className="flex flex-wrap gap-2 flex-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={saving === 'avatar'}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blush to-lavender px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition disabled:opacity-50"
              >
                {saving === 'avatar' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                <span>Tải ảnh lên</span>
              </button>
              <button
                type="button"
                disabled={saving === 'avatar-reset'}
                onClick={handleResetAvatar}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-pink-200 px-3 py-2 text-xs font-medium text-ink/70 hover:bg-pink-50 transition disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Dùng mặc định</span>
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="url"
              value={avatarUrlInput}
              onChange={(e) => setAvatarUrlInput(e.target.value)}
              placeholder="Hoặc dán URL ảnh (https://...)"
              className="flex-1 min-w-0 rounded-xl border border-pink-200 bg-cream/60 px-3 py-2 text-xs text-ink placeholder:text-ink/35 focus:outline-none focus:ring-2 focus:ring-pink-200"
            />
            <button
              type="button"
              disabled={saving === 'avatar-url' || !avatarUrlInput.trim()}
              onClick={handleSaveAvatarUrl}
              className="rounded-xl bg-pink-100 hover:bg-pink-200/80 px-3.5 py-2 text-xs font-semibold text-ink transition disabled:opacity-40 shrink-0"
            >
              Lưu
            </button>
          </div>
        </section>

        {/* Nickname section */}
        <section className="rounded-2xl bg-white/85 border border-pink-100 p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-ink">Biệt danh Miao gọi em</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={40}
              className="flex-1 min-w-0 rounded-xl border border-pink-200 bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-pink-200"
            />
            <button
              type="button"
              disabled={saving === 'nickname' || !nickname.trim()}
              onClick={handleSaveNickname}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F472B6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition disabled:opacity-50 shrink-0"
            >
              {saving === 'nickname' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Lưu</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {NICKNAME_SUGGESTIONS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setNickname(chip)}
                className={`text-xs px-3 py-1 rounded-full border transition ${
                  nickname.trim() === chip
                    ? 'bg-gradient-to-r from-[#F472B6] to-[#A78BFA] text-white border-transparent'
                    : 'bg-white text-ink/70 border-pink-100 hover:border-pink-300'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        </section>

        {/* Persona section */}
        <section className="rounded-2xl bg-white/85 border border-pink-100 p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-ink">Gu bạn trai của Miao AI</h2>
          <PersonaPicker
            value={personaId}
            customPrompt={customPrompt}
            onChange={setPersonaId}
            onCustomPromptChange={setCustomPrompt}
          />
          <button
            type="button"
            disabled={saving === 'persona'}
            onClick={handleSavePersona}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F472B6] to-[#A78BFA] py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition disabled:opacity-50"
          >
            {saving === 'persona' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Lưu gu bạn trai</span>
          </button>
        </section>

        {/* Push notification section */}
        <section className="rounded-2xl bg-white/85 border border-pink-100 p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-ink">Thông báo đẩy (Push Notification)</h2>
          <PushSetup mode="settings" />
        </section>
      </div>

      {/* Toast */}
      {toast && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-ink/85 text-white text-xs font-medium px-4 py-2 shadow-lg animate-bubble-in">
          {toast}
        </div>
      )}
    </div>
  );
}
