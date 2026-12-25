'use client';

import { useState } from 'react';

interface BotAvatarProps {
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  alt?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BotAvatarProps['size']>, string> = {
  xs: 'w-6 h-6',
  sm: 'w-7 h-7',
  md: 'w-10 h-10',
  lg: 'w-16 h-16',
  xl: 'w-20 h-20',
};

const DOT_CLASSES: Record<NonNullable<BotAvatarProps['size']>, string> = {
  xs: 'w-2 h-2 border',
  sm: 'w-2 h-2 border',
  md: 'w-2.5 h-2.5 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-2',
};

export function BotAvatar({
  src,
  size = 'md',
  online = false,
  alt = 'Miao AI',
  className = '',
}: BotAvatarProps) {
  const [errored, setErrored] = useState(false);
  const resolvedSrc = !src || errored ? '/icons/icon-192.png' : src;

  return (
    <div className={`relative shrink-0 ${SIZE_CLASSES[size]} ${className}`}>
      <img
        src={resolvedSrc}
        alt={alt}
        onError={() => setErrored(true)}
        className="w-full h-full rounded-full object-cover border border-pink-100 bg-gradient-to-br from-blush to-lavender"
      />
      {online && (
        <span
          className={`absolute bottom-0 right-0 rounded-full bg-emerald-400 border-cream ${DOT_CLASSES[size]}`}
          aria-label="Đang hoạt động"
        />
      )}
    </div>
  );
}
