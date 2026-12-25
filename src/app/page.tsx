import { ChatApp } from '@/components/ChatApp';
import { Onboarding } from '@/components/Onboarding';
import { getMessages, getOrCreateConversation, getProfile } from '@/lib/db';
import { ensureBaseMemories } from '@/lib/memory';
import { getMiaoChatDate } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  try {
    const profile = await getProfile();
    await ensureBaseMemories();

    if (!profile.onboarding_completed) {
      return <Onboarding initialProfile={profile} />;
    }

    const chatDate = getMiaoChatDate(new Date());
    const { conversation } = await getOrCreateConversation(chatDate);
    const messages = await getMessages(conversation.id);

    return (
      <ChatApp
        initialProfile={profile}
        initialChatDate={chatDate}
        initialMessages={messages}
      />
    );
  } catch (err) {
    console.error('[HomePage]', err);
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="rounded-3xl bg-white/90 border border-pink-100 shadow-sm p-6 max-w-[340px]">
          <h1 className="text-base font-bold text-ink">Chưa kết nối được cơ sở dữ liệu</h1>
          <p className="text-xs text-ink/60 mt-2 leading-relaxed">
            Hãy kiểm tra lại biến môi trường <code>SUPABASE_URL</code>,{' '}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> và đảm bảo bạn đã chạy{' '}
            <code>supabase/schema.sql</code>.
          </p>
        </div>
      </main>
    );
  }
}
