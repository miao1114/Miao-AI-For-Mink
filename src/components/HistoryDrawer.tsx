'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Loader2, MessageCircleHeart, X } from 'lucide-react';
import { MessageList } from './MessageList';
import { splitBubbles } from '@/lib/bubbles';
import { formatChatDateLabel } from '@/lib/time';
import type { ChatMsg, ConversationListItem, Message } from '@/lib/types';

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  todayChatDate: string;
  botAvatarUrl: string | null;
}

export function HistoryDrawer({
  open,
  onClose,
  todayChatDate,
  botAvatarUrl,
}: HistoryDrawerProps) {
  const [items, setItems] = useState<ConversationListItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSummary, setSelectedSummary] = useState<string | null>(null);
  const [selectedMsgs, setSelectedMsgs] = useState<ChatMsg[]>([]);
  const [loadingConv, setLoadingConv] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoadingList(true);
    fetch('/api/conversations')
      .then((res) => res.json())
      .then((data: { conversations?: ConversationListItem[] }) => {
        setItems(data.conversations || []);
      })
      .catch(() => setItems([]))
      .finally(() => setLoadingList(false));
  }, [open]);

  const openConversation = async (chatDate: string) => {
    if (chatDate === todayChatDate) {
      setSelectedDate(null);
      onClose();
      return;
    }

    setSelectedDate(chatDate);
    setSelectedSummary(null);
    setSelectedMsgs([]);
    setLoadingConv(true);

    try {
      const res = await fetch(`/api/conversations/${chatDate}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        chatDate: string;
        summary: string | null;
        messages: Message[];
      };
      setSelectedSummary(data.summary);
      setSelectedMsgs(
        (data.messages || []).map((m) => ({
          id: m.id,
          role: m.role,
          bubbles: m.role === 'assistant' ? splitBubbles(m.content) : [m.content],
          created_at: m.created_at,
          is_proactive: m.is_proactive,
        }))
      );
    } finally {
      setLoadingConv(false);
    }
  };

  if (!open && !selectedDate) return null;

  return (
    <>
      {/* Drawer */}
      {open && (
        <div className="absolute inset-0 z-40 flex">
          <div
            className="absolute inset-0 bg-ink/25 backdrop-blur-[2px] transition-opacity"
            onClick={onClose}
          />
          <aside className="relative z-10 w-[82%] max-w-[320px] h-full bg-cream shadow-2xl flex flex-col border-r border-pink-100">
            <div className="px-4 pt-[max(env(safe-area-inset-top),0.875rem)] pb-3 border-b border-pink-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-pink-400" />
                <h2 className="font-semibold text-sm text-ink">Lịch sử trò chuyện</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full hover:bg-pink-100/60 flex items-center justify-center text-ink/60"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto miao-scroll p-3 space-y-2">
              {loadingList ? (
                <div className="flex items-center justify-center py-10 text-ink/40">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              ) : items.length === 0 ? (
                <p className="text-xs text-ink/45 text-center py-10">Chưa có ngày chat nào.</p>
              ) : (
                items.map((item) => {
                  const isToday = item.chat_date === todayChatDate;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openConversation(item.chat_date)}
                      className={`w-full text-left rounded-2xl p-3 border transition ${
                        isToday
                          ? 'bg-gradient-to-r from-pink-50 to-purple-50 border-pink-200'
                          : 'bg-white/80 border-pink-100/80 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">
                          {formatChatDateLabel(item.chat_date)}
                        </span>
                        {isToday && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F472B6] to-[#A78BFA] text-white shrink-0">
                            Hôm nay
                          </span>
                        )}
                      </div>
                      {item.summary ? (
                        <p className="text-[11px] text-ink/60 line-clamp-2 mt-1 leading-relaxed">
                          {item.summary}
                        </p>
                      ) : (
                        <p className="text-[11px] text-ink/40 mt-1 italic">Chưa có tóm tắt</p>
                      )}
                      <div className="flex items-center gap-1 mt-1.5 text-[10px] text-ink/45">
                        <MessageCircleHeart className="w-3 h-3 text-pink-300" />
                        <span>{item.message_count} tin nhắn</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Read-only full-screen overlay for a past day */}
      {selectedDate && (
        <div className="absolute inset-0 z-50 bg-cream flex flex-col">
          <header className="px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 bg-cream/90 backdrop-blur-md border-b border-pink-100 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="w-9 h-9 rounded-full hover:bg-pink-100/60 flex items-center justify-center text-ink/75"
              aria-label="Quay lại"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-ink truncate">
                {formatChatDateLabel(selectedDate)}
              </h3>
              <p className="text-[11px] text-ink/50">Ký ức đã qua</p>
            </div>
          </header>

          <div className="px-4 py-2 bg-purple-50/70 border-b border-purple-100/70 text-center text-[11px] font-medium text-ink/60 shrink-0">
            Chế độ chỉ đọc
          </div>

          {selectedSummary && (
            <div className="mx-3.5 mt-3 p-3 rounded-2xl bg-white/80 border border-pink-100 text-xs text-ink/70 leading-relaxed shrink-0">
              <span className="font-semibold text-ink/85">Tóm tắt: </span>
              {selectedSummary}
            </div>
          )}

          <div className="flex-1 overflow-y-auto overscroll-contain miao-scroll flex flex-col">
            {loadingConv ? (
              <div className="flex-1 flex items-center justify-center text-ink/40">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : (
              <MessageList
                messages={selectedMsgs}
                todayChatDate={selectedDate}
                botAvatarUrl={botAvatarUrl}
                emptyText="Ngày này hai đứa chưa nhắn tin cho nhau."
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
