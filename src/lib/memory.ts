import { getAI, getMemoryModel } from './ai';
import { findMissingBaseMemories, normalizeFact } from './base-identity';
import {
  countMessages,
  getConversationById,
  getMemories,
  getMessages,
  getPreviousConversation,
  getProfile,
  insertMemories,
  setConversationSummary,
  updateProfile,
} from './db';
import { clampScore, levelFromScore } from './intimacy';
import { MEMORY_EXTRACTOR_PROMPT, SUMMARY_PROMPT } from './prompts';
import type { MemoryCategory } from './types';

const VALID_CATEGORIES = new Set<MemoryCategory>([
  'preference',
  'personality',
  'life_event',
  'emotion',
  'relationship',
]);

let baseMemoriesEnsured = false;
let ensureBaseMemoriesPromise: Promise<void> | null = null;

export async function ensureBaseMemories(): Promise<void> {
  if (baseMemoriesEnsured) return;
  if (ensureBaseMemoriesPromise) return ensureBaseMemoriesPromise;

  ensureBaseMemoriesPromise = (async () => {
    try {
      const existing = await getMemories();
      const missing = findMissingBaseMemories(existing);
      if (missing.length > 0) {
        await insertMemories(missing);
      }
      baseMemoriesEnsured = true;
    } catch (err) {
      console.error('[memory:ensureBaseMemories]', err);
      baseMemoriesEnsured = false;
    } finally {
      ensureBaseMemoriesPromise = null;
    }
  })();

  return ensureBaseMemoriesPromise;
}

function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Could not parse JSON from model output');
  }
}

export async function summarizeConversation(conversationId: string): Promise<void> {
  try {
    const [conv, msgs] = await Promise.all([
      getConversationById(conversationId),
      getMessages(conversationId, 60),
    ]);
    if (!conv || msgs.length === 0) return;

    const transcript = msgs
      .map((m) => `${m.role === 'user' ? 'Em' : 'Anh'}: ${m.content.replace(/\|\|\|/g, ' ')}`)
      .join('\n');

    const userContent = [
      conv.summary ? `Tóm tắt trước đó:\n${conv.summary}\n` : '',
      `Các tin nhắn:\n${transcript}`,
    ]
      .filter(Boolean)
      .join('\n');

    const res = await getAI().chat.completions.create({
      model: getMemoryModel(),
      temperature: 0.3,
      max_tokens: 350,
      messages: [
        { role: 'system', content: SUMMARY_PROMPT },
        { role: 'user', content: userContent },
      ],
    });

    const summary = res.choices[0]?.message?.content?.trim();
    if (summary) {
      await setConversationSummary(conversationId, summary);
    }
  } catch (err) {
    console.error('[memory:summarizeConversation]', err);
  }
}

export async function finalizePreviousDay(chatDate: string): Promise<void> {
  try {
    const prev = await getPreviousConversation(chatDate);
    if (!prev) return;
    const total = await countMessages(prev.id);
    if (total > 0) {
      await summarizeConversation(prev.id);
    }
  } catch (err) {
    console.error('[memory:finalizePreviousDay]', err);
  }
}

async function maybeSummarize(conversationId: string): Promise<void> {
  try {
    const [conv, total] = await Promise.all([
      getConversationById(conversationId),
      countMessages(conversationId),
    ]);
    if (!conv) return;

    const needsInitial = !conv.summary && total >= 4;
    const needsPeriodic =
      total >= 8 && Math.floor(total / 8) > Math.floor((total - 2) / 8);

    if (needsInitial || needsPeriodic) {
      await summarizeConversation(conversationId);
    }
  } catch (err) {
    console.error('[memory:maybeSummarize]', err);
  }
}

export async function runBackgroundMemory(input: {
  conversationId: string;
  userText: string;
  assistantText: string;
}): Promise<void> {
  try {
    const existing = await getMemories();
    const existingList = existing.map((m) => `- [${m.category}] ${m.fact}`).join('\n') || '(trống)';
    const existingNormalized = new Set(existing.map((m) => normalizeFact(m.fact)));

    const userPayload = `Ký ức hiện có:\n${existingList}\n\nTrao đổi mới nhất:\nEm: ${input.userText}\nAnh: ${input.assistantText.replace(/\|\|\|/g, ' ')}`;

    const ai = getAI();
    const model = getMemoryModel();
    let rawContent = '';

    try {
      const res = await ai.chat.completions.create({
        model,
        temperature: 0.2,
        max_tokens: 400,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: MEMORY_EXTRACTOR_PROMPT },
          { role: 'user', content: userPayload },
        ],
      });
      rawContent = res.choices[0]?.message?.content || '';
    } catch (firstErr) {
      console.warn('[memory] JSON mode failed, retrying without response_format:', firstErr);
      const retry = await ai.chat.completions.create({
        model,
        temperature: 0.2,
        max_tokens: 400,
        messages: [
          { role: 'system', content: MEMORY_EXTRACTOR_PROMPT },
          { role: 'user', content: userPayload },
        ],
      });
      rawContent = retry.choices[0]?.message?.content || '';
    }

    let delta = 1;
    const toInsert: Array<{ category: MemoryCategory; fact: string }> = [];

    try {
      const parsed = extractJson(rawContent) as {
        new_memories?: Array<{ category?: string; fact?: string }>;
        intimacy_delta?: number;
      };

      if (typeof parsed?.intimacy_delta === 'number' && Number.isFinite(parsed.intimacy_delta)) {
        delta = Math.min(6, Math.max(1, Math.round(parsed.intimacy_delta)));
      }

      if (Array.isArray(parsed?.new_memories)) {
        for (const item of parsed.new_memories) {
          if (toInsert.length >= 5) break;
          const cat = item?.category as MemoryCategory;
          const fact = typeof item?.fact === 'string' ? item.fact.trim() : '';
          if (!VALID_CATEGORIES.has(cat) || !fact) continue;
          const norm = normalizeFact(fact);
          if (!norm || existingNormalized.has(norm)) continue;
          existingNormalized.add(norm);
          toInsert.push({ category: cat, fact });
        }
      }
    } catch (parseErr) {
      console.error('[memory] Failed to parse extractor JSON:', parseErr);
    }

    if (toInsert.length > 0) {
      await insertMemories(toInsert);
    }

    const profile = await getProfile();
    const newScore = clampScore(profile.intimacy_score + delta);
    const newLevel = levelFromScore(newScore);
    await updateProfile({
      intimacy_score: newScore,
      intimacy_level: newLevel,
    });

    await maybeSummarize(input.conversationId);
  } catch (err) {
    console.error('[memory:runBackgroundMemory]', err);
  }
}
