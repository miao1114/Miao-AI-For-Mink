'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { BotAvatar } from './BotAvatar';
import { PersonaPicker } from './PersonaPicker';
import { PushSetup } from './PushSetup';
import { NICKNAME_SUGGESTIONS } from '@/lib/constants';
import type { PersonaId, Profile } from '@/lib/types';

interface OnboardingProps {
  initialProfile: Profile;
}

export function Onboarding({ initialProfile }: OnboardingProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [userName, setUserName] = useState(initialProfile.user_name || '');
  const [nickname, setNickname] = useState(initialProfile.user_nickname || 'Bảo bối');
  const [personaId, setPersonaId] = useState<PersonaId>(initialProfile.persona_id || 'senior_warm');
  const [customPrompt, setCustomPrompt] = useState(initialProfile.custom_persona_prompt || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canNextStep1 = nickname.trim().length > 0;
  const canNextStep2 = personaId !== 'custom' || customPrompt.trim().length > 0;

  const finish = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_name: userName.trim(),
          user_nickname: nickname.trim() || 'Bảo bối',
          persona_id: personaId,
          custom_persona_prompt: personaId === 'custom' ? customPrompt.trim() : null,
          onboarding_completed: true,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || 'Chưa lưu được thiết lập. Em thử lại nhé.');
        return;
      }
      router.refresh();
    } catch {
      setError('Không kết nối được máy chủ.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="flex-1 flex flex-col bg-gradient-to-b from-cream via-pink-50/30 to-purple-50/30 overflow-hidden">
      {/* Top bar with progress dots */}
      <div className="px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-3 flex items-center justify-between shrink-0">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep((s) => (s === 3 ? 2 : 1));
            }}
            className="w-9 h-9 rounded-full bg-white/80 border border-pink-100 flex items-center justify-center text-ink/70 hover:bg-white transition"
            aria-label="Quay lại"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        ) : (
          <div className="w-9 h-9" />
        )}

        <div className="flex items-center gap-2">
          {[1, 2, 3].map((dot) => (
            <span
              key={dot}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                step === dot
                  ? 'w-7 bg-gradient-to-r from-[#F472B6] to-[#A78BFA]'
                  : dot < step
                  ? 'w-3 bg-blush/80'
                  : 'w-2 bg-pink-200/70'
              }`}
            />
          ))}
        </div>

        <span className="text-xs font-medium text-ink/45 w-9 text-right">{step}/3</span>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto miao-scroll px-5 py-3">
        {step === 1 && (
          <div className="animate-bubble-in space-y-6">
            <div className="text-center pt-2">
              <BotAvatar
                src={initialProfile.bot_avatar_url}
                size="xl"
                online
                className="mx-auto mb-4 shadow-md rounded-full"
              />
              <h1 className="text-xl font-bold text-ink">Chào mừng em đến với Miao AI</h1>
              <p className="text-sm text-ink/60 mt-1">
                Cho anh biết một chút để anh gọi em thật ngọt nhé
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink/70 mb-1.5">
                  Tên của em
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  maxLength={40}
                  placeholder="Ví dụ: Linh, Vy, An..."
                  className="w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-ink placeholder:text-ink/35 focus:outline-none focus:ring-2 focus:ring-pink-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink/70 mb-1.5">
                  Biệt danh em muốn Miao gọi
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={40}
                  placeholder="Ví dụ: Bảo bối"
                  className="w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-ink placeholder:text-ink/35 focus:outline-none focus:ring-2 focus:ring-pink-200"
                />
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {NICKNAME_SUGGESTIONS.map((chip) => {
                    const active = nickname.trim() === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setNickname(chip)}
                        className={`text-xs px-3 py-1.5 rounded-full border transition ${
                          active
                            ? 'bg-gradient-to-r from-[#F472B6] to-[#A78BFA] text-white border-transparent shadow-sm'
                            : 'bg-white/80 text-ink/70 border-pink-100 hover:border-pink-300'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="animate-bubble-in space-y-5">
            <div className="text-center pt-1">
              <h2 className="text-xl font-bold text-ink">Chọn Gu bạn trai của em</h2>
              <p className="text-sm text-ink/60 mt-1">
                Em luôn có thể đổi lại bất cứ lúc nào trong Cài đặt
              </p>
            </div>

            <PersonaPicker
              value={personaId}
              customPrompt={customPrompt}
              onChange={setPersonaId}
              onCustomPromptChange={setCustomPrompt}
            />
          </div>
        )}

        {step === 3 && (
          <div className="animate-bubble-in space-y-5">
            <div className="text-center pt-2">
              <div className="mx-auto mb-3 w-14 h-14 rounded-full bg-gradient-to-br from-blush to-lavender flex items-center justify-center shadow-md">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
              <h2 className="text-xl font-bold text-ink">Nhận tin nhắn từ Miao</h2>
              <p className="text-sm text-ink/60 mt-1">
                Bật thông báo để khi nhớ em, Miao có thể nhắn tin chủ động nhé 💕
              </p>
            </div>

            <div className="rounded-2xl bg-white/80 border border-pink-100 p-4 shadow-sm">
              <PushSetup mode="onboarding" />
            </div>

            {error && <p className="text-xs text-rose-500 text-center font-medium">{error}</p>}
          </div>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)] shrink-0">
        {step === 1 && (
          <button
            type="button"
            disabled={!canNextStep1}
            onClick={() => setStep(2)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F472B6] to-[#A78BFA] py-3.5 text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50"
          >
            <span>Tiếp tục</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}

        {step === 2 && (
          <button
            type="button"
            disabled={!canNextStep2}
            onClick={() => setStep(3)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F472B6] to-[#A78BFA] py-3.5 text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50"
          >
            <span>Tiếp tục</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}

        {step === 3 && (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={finish}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F472B6] to-[#A78BFA] py-3.5 text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Bắt đầu trò chuyện</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={finish}
              className="w-full py-1.5 text-xs font-medium text-ink/50 hover:text-ink/75 transition"
            >
              Để sau, vào chat ngay
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
