import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { getAI, getChatModel, mergeConsecutive } from './ai';
import { sanitizeAssistant } from './bubbles';
import {
  claimGreeting,
  countMessages,
  getMemories,
  getMessages,
  getOrCreateConversation,
  getPreviousConversation,
  getPreviousSummary,
  getProfile,
  insertMessage,
  releaseGreeting,
  updateProfile,
} from './db';
import { ensureBaseMemories } from './memory';
import { buildGreetingInstruction, buildSystemPrompt } from './prompts';
import { getMiaoChatDate, getVNHour } from './time';
import type { Conversation, Message } from './types';

const inFlight = new Set<string>();
const CLAIM_STALE_MS = 2 * 60_000;
let warnedUnsupportedColumn = false;

export async function getOrCreateTodayConversation(
  now: Date = new Date()
): Promise<{ conversation: Conversation; created: boolean; chatDate: string }> {
  const chatDate = getMiaoChatDate(now);
  const { conversation, created } = await getOrCreateConversation(chatDate);
  return { conversation, created, chatDate };
}

export async function prepareGreeting(
  conversationId: string,
  now: Date = new Date()
): Promise<{ ok: true } | { ok: false; reason: 'exists' | 'busy' }> {
  if ((await countMessages(conversationId)) > 0) {
    return { ok: false, reason: 'exists' };
  }

  if (inFlight.has(conversationId)) {
    return { ok: false, reason: 'busy' };
  }

  inFlight.add(conversationId);
  try {
    const staleBeforeIso = new Date(now.getTime() - CLAIM_STALE_MS).toISOString();
    const claim = await claimGreeting(conversationId, now.toISOString(), staleBeforeIso);

    if (claim === 'busy') {
      inFlight.delete(conversationId);
      return { ok: false, reason: 'busy' };
    }

    if (claim === 'unsupported' && !warnedUnsupportedColumn) {
      warnedUnsupportedColumn = true;
      console.warn(
        '[greeting] Column conversations.greeting_claimed_at missing; falling back to in-memory + pre-insert checks. Run supabase/migrations/002_opening_greeting.sql.'
      );
    }

    return { ok: true };
  } catch (err) {
    inFlight.delete(conversationId);
    throw err;
  }
}

export async function abortGreeting(conversationId: string): Promise<void> {
  inFlight.delete(conversationId);
  await releaseGreeting(conversationId);
}

export async function buildGreetingMessages(
  conversation: Conversation,
  chatDate: string,
  now: Date = new Date()
): Promise<ChatCompletionMessageParam[]> {
  void conversation;
  await ensureBaseMemories();
  const [profile, memories, previousSummary, prevConv] = await Promise.all([
    getProfile(),
    getMemories(),
    getPreviousSummary(chatDate),
    getPreviousConversation(chatDate),
  ]);

  const prevMessages = prevConv ? await getMessages(prevConv.id, 6) : [];
  const lastPrevUser = [...prevMessages].reverse().find((m) => m.role === 'user') ?? null;
  const isFirstEver = prevMessages.length === 0 && !previousSummary;

  const system = buildSystemPrompt({
    profile,
    memories,
    previousSummary,
    todaySummary: null,
    now,
  });

  const instruction = buildGreetingInstruction({
    now,
    hour: getVNHour(now),
    chatDate,
    lastPrevUserMessageAt: lastPrevUser?.created_at ?? null,
    isFirstEver,
  });

  const turns = mergeConsecutive([
    ...prevMessages.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user' as const, content: instruction },
  ]);

  return [{ role: 'system' as const, content: system }, ...turns];
}

export async function finalizeGreeting(
  conversationId: string,
  rawText: string,
  opts: { markProactive: boolean }
): Promise<Message | null> {
  try {
    const text = sanitizeAssistant(rawText);
    if (!text) {
      await releaseGreeting(conversationId);
      return null;
    }

    if ((await countMessages(conversationId)) > 0) {
      return null;
    }

    const msg = await insertMessage({
      conversation_id: conversationId,
      role: 'assistant',
      content: text,
      is_proactive: true,
    });

    if (opts.markProactive) {
      await updateProfile({ last_proactive_sent_at: new Date().toISOString() });
    }

    return msg;
  } finally {
    inFlight.delete(conversationId);
  }
}

export async function ensureOpeningGreeting(
  conversation: Conversation,
  chatDate: string,
  now: Date,
  opts: { markProactive: boolean }
): Promise<
  { status: 'created'; message: Message } | { status: 'exists' | 'busy' | 'skipped' | 'error' }
> {
  const prep = await prepareGreeting(conversation.id, now);
  if (!prep.ok) {
    return { status: prep.reason };
  }

  try {
    const messages = await buildGreetingMessages(conversation, chatDate, now);
    const res = await getAI().chat.completions.create({
      model: getChatModel(),
      messages,
      temperature: 0.95,
      max_tokens: 800,
    });

    if (res.choices[0]?.finish_reason === 'length') {
      console.warn('[greeting:ensureOpeningGreeting] response truncated by max_tokens');
    }

    const raw = res.choices[0]?.message?.content || '';
    const msg = await finalizeGreeting(conversation.id, raw, opts);
    if (!msg) return { status: 'skipped' };
    return { status: 'created', message: msg };
  } catch (err) {
    console.error('[greeting:ensureOpeningGreeting]', err);
    await abortGreeting(conversation.id);
    return { status: 'error' };
  }
}
