import { getSupabaseAdmin } from './supabase';
import type {
  Conversation,
  ConversationListItem,
  Memory,
  MemoryCategory,
  Message,
  Profile,
  PushSubscriptionRow,
} from './types';

function throwIfError(error: { message: string; code?: string } | null, context: string): void {
  if (error) {
    throw new Error(`[DB:${context}] ${error.message}${error.code ? ` (code=${error.code})` : ''}`);
  }
}

export async function getProfile(): Promise<Profile> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb.from('user_profile').select('*').limit(1).maybeSingle();
  throwIfError(error, 'getProfile.select');

  if (data) return data as Profile;

  const { error: upsertErr } = await sb
    .from('user_profile')
    .upsert({ singleton: true }, { onConflict: 'singleton', ignoreDuplicates: true });
  throwIfError(upsertErr, 'getProfile.upsert');

  const { data: created, error: reselectErr } = await sb
    .from('user_profile')
    .select('*')
    .limit(1)
    .single();
  throwIfError(reselectErr, 'getProfile.reselect');

  return created as Profile;
}

export async function updateProfile(
  patch: Partial<
    Pick<
      Profile,
      | 'user_name'
      | 'user_nickname'
      | 'persona_id'
      | 'custom_persona_prompt'
      | 'bot_avatar_url'
      | 'intimacy_score'
      | 'intimacy_level'
      | 'last_user_active_at'
      | 'last_proactive_sent_at'
      | 'onboarding_completed'
    >
  >
): Promise<Profile> {
  const sb = getSupabaseAdmin();
  const current = await getProfile();
  const { data, error } = await sb
    .from('user_profile')
    .update(patch)
    .eq('id', current.id)
    .select('*')
    .single();
  throwIfError(error, 'updateProfile');
  return data as Profile;
}

export async function claimProactiveSlot(
  profileId: string,
  nowIso: string,
  cutoffIso: string
): Promise<boolean> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('user_profile')
    .update({ last_proactive_sent_at: nowIso })
    .eq('id', profileId)
    .or(`last_proactive_sent_at.is.null,last_proactive_sent_at.lt.${cutoffIso}`)
    .select('id');
  throwIfError(error, 'claimProactiveSlot');
  return Array.isArray(data) && data.length > 0;
}

export async function getOrCreateConversation(
  chatDate: string
): Promise<{ conversation: Conversation; created: boolean }> {
  const sb = getSupabaseAdmin();

  const { data: existing, error: selErr } = await sb
    .from('conversations')
    .select('*')
    .eq('chat_date', chatDate)
    .maybeSingle();
  throwIfError(selErr, 'getOrCreateConversation.select');

  if (existing) {
    return { conversation: existing as Conversation, created: false };
  }

  const { data: inserted, error: insErr } = await sb
    .from('conversations')
    .insert({ chat_date: chatDate })
    .select('*')
    .single();

  if (insErr) {
    if (insErr.code === '23505') {
      const { data: retry, error: retryErr } = await sb
        .from('conversations')
        .select('*')
        .eq('chat_date', chatDate)
        .single();
      throwIfError(retryErr, 'getOrCreateConversation.retry');
      return { conversation: retry as Conversation, created: false };
    }
    throwIfError(insErr, 'getOrCreateConversation.insert');
  }

  return { conversation: inserted as Conversation, created: true };
}

export async function getConversationByDate(chatDate: string): Promise<Conversation | null> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('conversations')
    .select('*')
    .eq('chat_date', chatDate)
    .maybeSingle();
  throwIfError(error, 'getConversationByDate');
  return (data as Conversation) || null;
}

export async function listConversations(): Promise<ConversationListItem[]> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('conversations')
    .select('id, chat_date, summary, created_at, messages(count)')
    .order('chat_date', { ascending: false });
  throwIfError(error, 'listConversations');

  return (data || []).map((row) => {
    const counts = (row as { messages?: Array<{ count: number }> }).messages;
    const messageCount = Array.isArray(counts) && counts[0] ? Number(counts[0].count) : 0;
    return {
      id: row.id as string,
      chat_date: row.chat_date as string,
      summary: (row.summary as string | null) ?? null,
      message_count: messageCount,
    };
  });
}

export async function getMessages(conversationId: string, limit?: number): Promise<Message[]> {
  const sb = getSupabaseAdmin();
  if (typeof limit === 'number' && limit > 0) {
    const { data, error } = await sb
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(limit);
    throwIfError(error, 'getMessages.limited');
    return ((data || []) as Message[]).reverse();
  }

  const { data, error } = await sb
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  throwIfError(error, 'getMessages');
  return (data || []) as Message[];
}

export async function getRecentMessagesAll(limit: number): Promise<Message[]> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('messages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  throwIfError(error, 'getRecentMessagesAll');
  return ((data || []) as Message[]).reverse();
}

export async function countMessages(conversationId: string): Promise<number> {
  const sb = getSupabaseAdmin();
  const { count, error } = await sb
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('conversation_id', conversationId);
  throwIfError(error, 'countMessages');
  return count ?? 0;
}

export async function getConversationById(id: string): Promise<Conversation | null> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb.from('conversations').select('*').eq('id', id).maybeSingle();
  throwIfError(error, 'getConversationById');
  return (data as Conversation) || null;
}

export async function getPreviousSummary(chatDate: string): Promise<string | null> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('conversations')
    .select('summary')
    .lt('chat_date', chatDate)
    .not('summary', 'is', null)
    .order('chat_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  throwIfError(error, 'getPreviousSummary');
  return (data?.summary as string | null) ?? null;
}

export async function getPreviousConversation(chatDate: string): Promise<Conversation | null> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('conversations')
    .select('*')
    .lt('chat_date', chatDate)
    .order('chat_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  throwIfError(error, 'getPreviousConversation');
  return (data as Conversation) || null;
}

export async function setConversationSummary(id: string, summary: string): Promise<void> {
  const sb = getSupabaseAdmin();
  const { error } = await sb.from('conversations').update({ summary }).eq('id', id);
  throwIfError(error, 'setConversationSummary');
}

export async function insertMessage(input: {
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  is_proactive?: boolean;
}): Promise<Message> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('messages')
    .insert({
      conversation_id: input.conversation_id,
      role: input.role,
      content: input.content,
      is_proactive: input.is_proactive ?? false,
    })
    .select('*')
    .single();
  throwIfError(error, 'insertMessage');
  return data as Message;
}

export async function getMemories(): Promise<Memory[]> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('memories')
    .select('*')
    .order('created_at', { ascending: true });
  throwIfError(error, 'getMemories');
  return (data || []) as Memory[];
}

export async function insertMemories(
  rows: Array<{ category: MemoryCategory; fact: string }>
): Promise<void> {
  if (rows.length === 0) return;
  const sb = getSupabaseAdmin();
  const { error } = await sb.from('memories').insert(rows);
  throwIfError(error, 'insertMemories');
}

export async function upsertPushSubscription(sub: {
  endpoint: string;
  p256dh: string;
  auth: string;
}): Promise<void> {
  const sb = getSupabaseAdmin();
  const { error } = await sb
    .from('push_subscriptions')
    .upsert(sub, { onConflict: 'endpoint' });
  throwIfError(error, 'upsertPushSubscription');
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  const sb = getSupabaseAdmin();
  const { error } = await sb.from('push_subscriptions').delete().eq('endpoint', endpoint);
  throwIfError(error, 'deletePushSubscription');
}

export async function listPushSubscriptions(): Promise<PushSubscriptionRow[]> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb.from('push_subscriptions').select('*');
  throwIfError(error, 'listPushSubscriptions');
  return (data || []) as PushSubscriptionRow[];
}

export async function claimGreeting(
  conversationId: string,
  nowIso: string,
  staleBeforeIso: string
): Promise<'claimed' | 'busy' | 'unsupported'> {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('conversations')
    .update({ greeting_claimed_at: nowIso })
    .eq('id', conversationId)
    .or(`greeting_claimed_at.is.null,greeting_claimed_at.lt.${staleBeforeIso}`)
    .select('id');

  if (error) {
    if (
      error.code === '42703' ||
      error.code === 'PGRST204' ||
      (error.message && error.message.includes('greeting_claimed_at'))
    ) {
      return 'unsupported';
    }
    throwIfError(error, 'claimGreeting');
  }

  return Array.isArray(data) && data.length > 0 ? 'claimed' : 'busy';
}

export async function releaseGreeting(conversationId: string): Promise<void> {
  try {
    const sb = getSupabaseAdmin();
    await sb
      .from('conversations')
      .update({ greeting_claimed_at: null })
      .eq('id', conversationId);
  } catch {
    // swallow errors (including unsupported column)
  }
}
