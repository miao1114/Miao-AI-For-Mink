'use client';

import { BotAvatar } from './BotAvatar';
import { formatDividerLabel, formatVNTime } from '@/lib/time';
import type { ChatMsg } from '@/lib/types';

interface MessageListProps {
  messages: ChatMsg[];
  todayChatDate: string;
  botAvatarUrl: string | null;
  isTyping?: boolean;
  emptyText?: string;
}

const GAP_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes

function getBubbleRadius(
  role: 'user' | 'assistant',
  index: number,
  total: number
): string {
  const isFirst = index === 0;
  const isLast = index === total - 1;
  if (role === 'user') {
    if (total === 1) return 'rounded-3xl rounded-br-lg';
    if (isFirst) return 'rounded-3xl rounded-br-md';
    if (isLast) return 'rounded-3xl rounded-tr-md rounded-br-lg';
    return 'rounded-3xl rounded-r-md';
  }
  if (total === 1) return 'rounded-3xl rounded-bl-lg';
  if (isFirst) return 'rounded-3xl rounded-bl-md';
  if (isLast) return 'rounded-3xl rounded-tl-md rounded-bl-lg';
  return 'rounded-3xl rounded-l-md';
}

export function MessageList({
  messages,
  todayChatDate,
  botAvatarUrl,
  isTyping = false,
  emptyText = 'Miao đang chờ tin nhắn đầu tiên của em 💌',
}: MessageListProps) {
  if (messages.length === 0 && !isTyping) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-8 text-center py-12">
        <BotAvatar src={botAvatarUrl} size="xl" online className="mb-4 shadow-md rounded-full" />
        <p className="text-sm font-medium text-ink/75">{emptyText}</p>
        <p className="text-xs text-ink/45 mt-1.5">
          Gửi một lời chào để bắt đầu cuộc trò chuyện hôm nay nhé ✨
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-3.5 py-4">
      {messages.map((msg, msgIdx) => {
        const prev = msgIdx > 0 ? messages[msgIdx - 1] : null;
        const msgTime = new Date(msg.created_at).getTime();
        const prevTime = prev ? new Date(prev.created_at).getTime() : 0;
        const showDivider = msgIdx === 0 || msgTime - prevTime >= GAP_THRESHOLD_MS;

        const isUser = msg.role === 'user';
        const bubbles = msg.bubbles.length > 0 ? msg.bubbles : [];

        if (bubbles.length === 0) return null;

        return (
          <div key={msg.id} className="flex flex-col">
            {showDivider && (
              <div className="flex justify-center my-2">
                <span className="text-[11px] font-medium text-ink/45 bg-white/70 border border-pink-100/70 px-2.5 py-0.5 rounded-full">
                  {formatDividerLabel(msg.created_at, todayChatDate)}
                </span>
              </div>
            )}

            <div className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
              {!isUser && <BotAvatar src={botAvatarUrl} size="sm" className="mb-4" />}

              <div
                className={`flex flex-col gap-1 max-w-[78%] ${
                  isUser ? 'items-end' : 'items-start'
                }`}
              >
                {bubbles.map((bubble, bIdx) => (
                  <div
                    key={`${msg.id}-${bIdx}`}
                    className={`animate-bubble-in px-3.5 py-2.5 text-[15px] leading-[1.45] whitespace-pre-wrap break-words ${getBubbleRadius(
                      msg.role,
                      bIdx,
                      bubbles.length
                    )} ${
                      isUser
                        ? 'bg-gradient-to-br from-[#F472B6] to-[#A78BFA] text-white shadow-sm'
                        : 'bg-white text-ink border border-pink-100/90 shadow-[0_1px_4px_rgba(249,168,212,0.16)]'
                    }`}
                  >
                    {bubble}
                  </div>
                ))}

                <span
                  className={`text-[10px] text-ink/40 px-1.5 mt-0.5 ${
                    isUser ? 'text-right' : 'text-left'
                  }`}
                >
                  {formatVNTime(msg.created_at)}
                </span>
              </div>
            </div>
          </div>
        );
      })}

      {isTyping && (
        <div className="flex items-end gap-2 justify-start animate-bubble-in">
          <BotAvatar src={botAvatarUrl} size="sm" />
          <div className="bg-white border border-pink-100/90 shadow-[0_1px_4px_rgba(249,168,212,0.16)] rounded-3xl rounded-bl-lg px-4 py-3 flex items-center gap-1.5">
            <span className="typing-dot w-2 h-2 rounded-full bg-blush" />
            <span className="typing-dot w-2 h-2 rounded-full bg-pink-300" />
            <span className="typing-dot w-2 h-2 rounded-full bg-lavender" />
          </div>
        </div>
      )}
    </div>
  );
}
