import React from 'react';

export type ContentStatus =
  | 'IDEA'
  | 'IN_PRODUCTION'
  | 'NEEDS_APPROVAL'
  | 'APPROVED'
  | 'READY'
  | 'READY_FOR_AUDIO'
  | 'SCHEDULED'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'FAILED';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const normStatus = (status || 'IDEA').toUpperCase() as ContentStatus;

  const config: Record<
    ContentStatus,
    { label: string; bg: string; text: string; border: string; dot: string }
  > = {
    IDEA: {
      label: 'Idea',
      bg: 'bg-pink-50',
      text: 'text-pink-700',
      border: 'border-pink-200',
      dot: 'bg-pink-400',
    },
    IN_PRODUCTION: {
      label: 'In production',
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200',
      dot: 'bg-rose-500',
    },
    NEEDS_APPROVAL: {
      label: 'Needs approval',
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      dot: 'bg-amber-500',
    },
    APPROVED: {
      label: 'Approved',
      bg: 'bg-teal-50',
      text: 'text-teal-800',
      border: 'border-teal-300',
      dot: 'bg-teal-600',
    },
    READY: {
      label: 'Ready',
      bg: 'bg-emerald-50',
      text: 'text-emerald-700',
      border: 'border-emerald-200',
      dot: 'bg-emerald-500',
    },
    READY_FOR_AUDIO: {
      label: 'Ready in Drafts',
      bg: 'bg-[#FDF7E1]',
      text: 'text-[#093189]',
      border: 'border-[#093189]/40',
      dot: 'bg-[#FC0500]',
    },
    SCHEDULED: {
      label: 'Scheduled',
      bg: 'bg-fuchsia-50',
      text: 'text-fuchsia-700',
      border: 'border-fuchsia-200',
      dot: 'bg-fuchsia-500 animate-pulse',
    },
    PUBLISHING: {
      label: 'Publishing',
      bg: 'bg-purple-50',
      text: 'text-purple-700',
      border: 'border-purple-200',
      dot: 'bg-purple-500 animate-ping',
    },
    PUBLISHED: {
      label: 'Published',
      bg: 'bg-pink-100',
      text: 'text-pink-900',
      border: 'border-pink-300',
      dot: 'bg-pink-600',
    },
    FAILED: {
      label: 'Failed',
      bg: 'bg-red-50',
      text: 'text-red-700',
      border: 'border-red-200',
      dot: 'bg-red-500',
    },
  };

  const current = config[normStatus] || config.IDEA;
  const sizeClasses =
    size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-1 font-medium';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${current.bg} ${current.text} ${current.border} ${sizeClasses}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`} />
      <span>{current.label}</span>
    </span>
  );
}
