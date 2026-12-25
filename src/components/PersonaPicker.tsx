'use client';

import { Check } from 'lucide-react';
import { PERSONAS } from '@/lib/personas';
import type { PersonaId } from '@/lib/types';

interface PersonaPickerProps {
  value: PersonaId;
  customPrompt: string;
  onChange: (id: PersonaId) => void;
  onCustomPromptChange: (val: string) => void;
}

export function PersonaPicker({
  value,
  customPrompt,
  onChange,
  onCustomPromptChange,
}: PersonaPickerProps) {
  return (
    <div className="space-y-2.5">
      {PERSONAS.map((persona) => {
        const selected = value === persona.id;
        return (
          <button
            key={persona.id}
            type="button"
            onClick={() => onChange(persona.id)}
            className={`w-full text-left p-3.5 rounded-2xl border transition-all duration-150 flex items-start gap-3 ${
              selected
                ? 'border-pink-300 bg-gradient-to-r from-pink-50 to-purple-50 shadow-sm'
                : 'border-pink-100/80 bg-white/80 hover:bg-white'
            }`}
          >
            <span className="text-xl leading-none mt-0.5 shrink-0">{persona.emoji}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-ink">{persona.name}</span>
                {selected && (
                  <span className="w-5 h-5 rounded-full bg-gradient-to-br from-blush to-lavender text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}
              </div>
              <p className="text-xs text-ink/65 mt-0.5 leading-relaxed">{persona.tagline}</p>
            </div>
          </button>
        );
      })}

      {value === 'custom' && (
        <div className="pt-1">
          <label className="block text-xs font-medium text-ink/70 mb-1.5">
            Mô tả tính cách Miao AI của riêng em
          </label>
          <textarea
            value={customPrompt}
            onChange={(e) => onCustomPromptChange(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="Ví dụ: Anh là bạn trai hơi kiệm lời, thích nấu ăn cho em, hay trêu em lúc em dỗi nhưng luôn ôm em ngủ..."
            className="w-full rounded-2xl border border-pink-200 bg-white px-3.5 py-2.5 text-ink placeholder:text-ink/35 focus:outline-none focus:ring-2 focus:ring-pink-200 resize-none"
          />
        </div>
      )}
    </div>
  );
}
