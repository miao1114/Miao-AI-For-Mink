export type PersonaId = 'ceo_cold' | 'senior_warm' | 'puppy_clingy' | 'custom';

export type MemoryCategory =
  | 'preference'
  | 'personality'
  | 'life_event'
  | 'emotion'
  | 'relationship';

export interface Profile {
  id: string;
  user_name: string;
  user_nickname: string;
  persona_id: PersonaId;
  custom_persona_prompt: string | null;
  bot_avatar_url: string | null;
  intimacy_score: number;
  intimacy_level: number;
  last_user_active_at: string;
  last_proactive_sent_at: string | null;
  onboarding_completed: boolean;
  updated_at: string;
}

export interface Conversation {
  id: string;
  chat_date: string;
  summary: string | null;
  greeting_claimed_at?: string | null;
  created_at: string;
}

export interface ConversationListItem {
  id: string;
  chat_date: string;
  summary: string | null;
  message_count: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  is_proactive: boolean;
  created_at: string;
}

export interface Memory {
  id: string;
  category: MemoryCategory;
  fact: string;
  created_at: string;
}

export interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
}

export interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  bubbles: string[];
  created_at: string;
  is_proactive: boolean;
}
