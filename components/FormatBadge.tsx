import React from 'react';
import { Film, Layers, Image as ImageIcon, LayoutTemplate } from 'lucide-react';

interface FormatBadgeProps {
  format: string;
  size?: 'sm' | 'md';
}

export function FormatBadge({ format, size = 'sm' }: FormatBadgeProps) {
  const norm = (format || 'REEL').toUpperCase();

  let label = 'Reel';
  let Icon = Film;
  let bg = 'bg-pink-100/70';
  let text = 'text-pink-800';

  if (norm === 'CAROUSEL') {
    label = 'Carousel';
    Icon = Layers;
    bg = 'bg-rose-100/70';
    text = 'text-rose-800';
  } else if (norm === 'SINGLE_IMAGE' || norm === 'SINGLE IMAGE' || norm === 'POST') {
    label = 'Single Image';
    Icon = ImageIcon;
    bg = 'bg-fuchsia-100/70';
    text = 'text-fuchsia-800';
  } else if (norm === 'STATIC') {
    label = 'Static';
    Icon = LayoutTemplate;
    bg = 'bg-pink-50';
    text = 'text-pink-700';
  }

  const iconSize = size === 'sm' ? 12 : 14;
  const sizeClasses =
    size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-1 font-medium';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${bg} ${text} ${sizeClasses}`}
    >
      <Icon size={iconSize} />
      <span>{label}</span>
    </span>
  );
}
