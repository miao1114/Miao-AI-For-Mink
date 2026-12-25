'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { History, SendHorizontal, Settings } from 'lucide-react';
import { BotAvatar } from './BotAvatar';
import { HistoryDrawer } from './HistoryDrawer';
import { MessageList } from './MessageList';
import { splitBubbles } from '@/lib/bubbles';
import { STREAM_ERROR_MARKER } from '@/lib/constants';
import type { ChatMsg, Message, Profile } from '@/lib/types';

interface ChatAppProps {
  initialProfile: Profile;
  initialChatDate: string;
  initialMessages: Message[];
}

function toChatMsgs(rows: Message[]): ChatMsg[] {
  return rows.map((m) => ({
    id: m.id,
    role: m.role,
    bubbles: m.role === 'assistant' ? splitBubbles(m.content) : [m.content],
    created_at: m.created_at,
    is_proactive: m.is_proactive,
  }));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function ChatApp({
  initialProfile,
  initialChatDate,
  initialMessages,
}: ChatAppProps) {
  const [chatDate, setChatDate] = useState(initialChatDate);
  const [messages, setMessages] = useState<ChatMsg[]>(() => toChatMsgs(initialMessages));
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const sendingRef = useRef(false);
  const greetingTriedRef = useRef<Set<string>>(new Set());
  const ensureGreetingRef = useRef<(forDate: string) => Promise<void>>(async () => {});
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, []);

  useEffect(() => {
    scrollToBottom(false);
  }, [scrollToBottom]);

  useEffect(() => {
    scrollToBottom(true);
  }, [messages, isTyping, scrollToBottom]);

  // Keep bottom visible when virtual keyboard resizes viewport
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => scrollToBottom(false);
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, [scrollToBottom]);

  const syncToday = useCallback(async () => {
    if (sendingRef.current) return;
    try {
      const res = await fetch('/api/chat/today', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { chatDate: string; messages: Message[] };
      if (!sendingRef.current) {
        setChatDate(data.chatDate);
        setMessages(toChatMsgs(data.messages || []));
        if ((data.messages || []).length === 0) {
          void ensureGreetingRef.current(data.chatDate);
        }
      }
    } catch {
      // silent background sync
    }
  }, []);

  const consumeAssistantStream = useCallback(
    async (
      res: Response,
      opts: { isProactive: boolean }
    ): Promise<{ hasError: boolean; shown: number }> => {
      if (!res.body) return { hasError: true, shown: 0 };

      const assistantId = `local-assistant-${Date.now()}`;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let revealedCount = 0;
      let lastShownAt = 0;
      let hasError = false;
      let assistantCreated = false;
      let shown = 0;

      const showBubble = async (rawBubble: string) => {
        const bubble = rawBubble
          .replace(/^\s*(?:Miao(?:\s*AI)?|Anh)\s*:\s*/i, '')
          .replace(/\*\*/g, '')
          .trim();
        if (!bubble) return;

        if (lastShownAt > 0) {
          const delay = 400 + Math.floor(Math.random() * 301); // 400–700ms
          const elapsed = Date.now() - lastShownAt;
          if (elapsed < delay) {
            await sleep(delay - elapsed);
          }
        }

        lastShownAt = Date.now();
        shown++;
        if (!assistantCreated) {
          assistantCreated = true;
          const newMsg: ChatMsg = {
            id: assistantId,
            role: 'assistant',
            bubbles: [bubble],
            created_at: new Date().toISOString(),
            is_proactive: opts.isProactive,
          };
          setMessages((prev) => [...prev, newMsg]);
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, bubbles: [...m.bubbles, bubble] } : m
            )
          );
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        if (buffer.includes(STREAM_ERROR_MARKER)) {
          hasError = true;
          buffer = buffer.replaceAll(STREAM_ERROR_MARKER, '');
        }

        // Wait until any <think>...</think> block is closed before splitting
        const cleanForSplit = buffer.replace(/<think>[\s\S]*?<\/think>/gi, '');
        if (/<think>(?![\s\S]*<\/think>)/i.test(cleanForSplit)) {
          continue;
        }

        const segments = cleanForSplit.split(/\|{3,}/);
        const completedCount = segments.length - 1;
        while (revealedCount < completedCount) {
          await showBubble(segments[revealedCount]);
          revealedCount++;
        }
      }

      buffer += decoder.decode();
      if (buffer.includes(STREAM_ERROR_MARKER)) {
        hasError = true;
        buffer = buffer.replaceAll(STREAM_ERROR_MARKER, '');
      }

      const finalClean = buffer.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      const allBubbles = splitBubbles(finalClean);
      while (revealedCount < allBubbles.length) {
        await showBubble(allBubbles[revealedCount]);
        revealedCount++;
      }

      return { hasError, shown };
    },
    []
  );

  const ensureGreeting = useCallback(
    async (forDate: string) => {
      if (greetingTriedRef.current.has(forDate) || sendingRef.current) return;
      greetingTriedRef.current.add(forDate);

      sendingRef.current = true;
      setSending(true);
      setIsTyping(true);

      try {
        const res = await fetch('/api/chat/greeting', { method: 'POST' });
        const contentType = res.headers.get('content-type') || '';

        if (res.ok && contentType.includes('text/plain') && res.body) {
          await consumeAssistantStream(res, { isProactive: true });
        } else if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json().catch(() => ({}))) as { status?: string };
          if (data.status === 'busy' || data.status === 'in_progress') {
            for (let i = 0; i < 10; i++) {
              await sleep(2000);
              const poll = await fetch('/api/chat/today', { cache: 'no-store' });
              if (!poll.ok) continue;
              const todayData = (await poll.json()) as {
                chatDate: string;
                messages: Message[];
              };
              if (todayData.messages && todayData.messages.length > 0) {
                setChatDate(todayData.chatDate);
                setMessages(toChatMsgs(todayData.messages));
                break;
              }
            }
          }
        }
      } catch {
        // silent fallback — user can still send messages normally
      } finally {
        setIsTyping(false);
        setSending(false);
        sendingRef.current = false;
        void syncToday();
      }
    },
    [consumeAssistantStream, syncToday]
  );

  useEffect(() => {
    ensureGreetingRef.current = ensureGreeting;
  }, [ensureGreeting]);

  useEffect(() => {
    if (messages.length === 0) {
      void ensureGreeting(chatDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncToday();
      }
    };
    const onFocus = () => {
      void syncToday();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncToday();
      }
    }, 60_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [syncToday]);

  const resizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = 120; // ~5 lines
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sendingRef.current) return;

    setNotice(null);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    const userMsg: ChatMsg = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      bubbles: [text],
      created_at: new Date().toISOString(),
      is_proactive: false,
    };

    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    sendingRef.current = true;
    setIsTyping(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });

      if (!res.ok || !res.body) {
        setNotice('Miao mất sóng chút xíu, em nhắn lại nhé 🥺');
        return;
      }

      const { hasError } = await consumeAssistantStream(res, { isProactive: false });
      if (hasError) {
        setNotice('Miao mất sóng chút xíu, em nhắn lại nhé 🥺');
      }
    } catch {
      setNotice('Miao mất sóng chút xíu, em nhắn lại nhé 🥺');
    } finally {
      setIsTyping(false);
      setSending(false);
      sendingRef.current = false;
      void syncToday();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      const isFinePointer =
        typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;
      if (isFinePointer) {
        e.preventDefault();
        void handleSend();
      }
    }
  };

  return (
    <>
      {/* Header */}
      <header className="px-3 pt-[max(env(safe-area-inset-top),0.625rem)] pb-2.5 bg-cream/90 backdrop-blur-md border-b border-pink-100/90 flex items-center justify-between gap-2 shrink-0 z-10">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="w-9 h-9 rounded-full hover:bg-pink-100/60 flex items-center justify-center text-ink/75 transition shrink-0"
            aria-label="Lịch sử trò chuyện"
          >
            <History className="w-5 h-5" />
          </button>

          <BotAvatar src={initialProfile.bot_avatar_url} size="md" online />

          <div className="min-w-0">
            <h1 className="text-[15px] font-bold text-ink leading-tight truncate">Miao AI</h1>
            <p className="text-[11px] leading-tight mt-0.5 text-ink/55 flex items-center gap-1">
              {isTyping ? (
                <span className="text-pink-400 font-medium">Đang nhập...</span>
              ) : (
                <span>Đang hoạt động</span>
              )}
            </p>
          </div>
        </div>

        <Link
          href="/settings"
          className="w-9 h-9 rounded-full hover:bg-pink-100/60 flex items-center justify-center text-ink/75 transition shrink-0"
          aria-label="Cài đặt"
        >
          <Settings className="w-5 h-5" />
        </Link>
      </header>

      {/* Messages area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overscroll-contain miao-scroll flex flex-col bg-gradient-to-b from-cream to-pink-50/25"
      >
        <MessageList
          messages={messages}
          todayChatDate={chatDate}
          botAvatarUrl={initialProfile.bot_avatar_url}
          isTyping={isTyping}
        />
      </div>

      {/* Inline error notice */}
      {notice && (
        <div className="px-4 py-1.5 bg-rose-50/90 border-t border-rose-100 text-center text-xs text-rose-500 font-medium shrink-0">
          {notice}
        </div>
      )}

      {/* Composer */}
      <div className="px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.625rem)] bg-cream/95 backdrop-blur-md border-t border-pink-100/90 shrink-0">
        <div className="flex items-end gap-2 bg-white rounded-[24px] border border-pink-200/80 shadow-sm px-3.5 py-1.5 focus-within:ring-2 focus-within:ring-pink-200/70 transition">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              resizeTextarea(e.target);
            }}
            onKeyDown={handleKeyDown}
            maxLength={2000}
            placeholder="Nhắn gì đó cho Miao..."
            className="flex-1 bg-transparent py-1.5 text-[15px] text-ink placeholder:text-ink/40 focus:outline-none resize-none max-h-[120px] leading-[1.4]"
          />
          <button
            type="button"
            disabled={sending || !input.trim()}
            onClick={() => void handleSend()}
            className="w-9 h-9 mb-0.5 rounded-full bg-gradient-to-br from-[#F472B6] to-[#A78BFA] text-white flex items-center justify-center shadow-sm hover:opacity-95 active:scale-95 transition disabled:opacity-40 shrink-0"
            aria-label="Gửi tin nhắn"
          >
            <SendHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      <HistoryDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        todayChatDate={chatDate}
        botAvatarUrl={initialProfile.bot_avatar_url}
      />
    </>
  );
}
