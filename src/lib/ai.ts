import OpenAI from 'openai';

let client: OpenAI | null = null;

export function getAI(): OpenAI {
  if (client) return client;

  const apiKey = process.env.AI_API_KEY;
  const baseURL = process.env.AI_BASE_URL;

  if (!apiKey) {
    throw new Error('Missing AI_API_KEY environment variable');
  }

  client = new OpenAI({
    apiKey,
    baseURL: baseURL || undefined,
  });

  return client;
}

export function getChatModel(): string {
  return process.env.AI_MODEL || 'deepseek-chat';
}

export function getMemoryModel(): string {
  return process.env.AI_MEMORY_MODEL || getChatModel();
}

export interface SimpleChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Merges consecutive messages with the same role because some
 * OpenAI-compatible providers reject non-alternating user/assistant turns.
 */
export function mergeConsecutive(messages: SimpleChatMessage[]): SimpleChatMessage[] {
  const merged: SimpleChatMessage[] = [];
  for (const msg of messages) {
    const content = msg.content.trim();
    if (!content) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.role === msg.role) {
      prev.content = `${prev.content}\n${content}`;
    } else {
      merged.push({ role: msg.role, content });
    }
  }
  return merged;
}
