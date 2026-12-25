import { SettingsClient } from '@/components/SettingsClient';
import { getProfile } from '@/lib/db';
import { getLevelInfo, levelProgress } from '@/lib/intimacy';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  try {
    const profile = await getProfile();
    const info = getLevelInfo(profile.intimacy_level);

    return (
      <SettingsClient
        initialProfile={profile}
        levelInfo={{
          level: info.level,
          label: info.label,
          progress: levelProgress(profile.intimacy_score),
        }}
      />
    );
  } catch (err) {
    console.error('[SettingsPage]', err);
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="rounded-3xl bg-white/90 border border-pink-100 shadow-sm p-6 max-w-[340px]">
          <h1 className="text-base font-bold text-ink">Không tải được cài đặt</h1>
          <p className="text-xs text-ink/60 mt-2">
            Hãy kiểm tra kết nối Supabase và thử tải lại trang.
          </p>
        </div>
      </main>
    );
  }
}
