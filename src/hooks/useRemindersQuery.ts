'use client';

/**
 * 提醒查询的 TanStack Query Hook
 *
 * 所有 Hook 共享同一个 ['reminders'] queryKey，通过 select 派生视图，
 * 避免每张卡片各自重复请求 /api/reminders。
 */

import { useQuery, queryOptions } from '@tanstack/react-query';
import type { Reminder } from '@/lib/db.client';

export const remindersQueryOptions = queryOptions({
  queryKey: ['reminders'] as const,
  queryFn: async (): Promise<Record<string, Reminder>> => {
    const response = await fetch('/api/reminders');

    if (!response.ok) {
      throw new Error(`Failed to fetch reminders: ${response.status}`);
    }

    return (await response.json()) as Record<string, Reminder>;
  },
  staleTime: 5 * 60 * 1000,
  gcTime: 10 * 60 * 1000,
  retry: 1,
});

export function useRemindersQuery(options?: { enabled?: boolean }) {
  return useQuery({
    ...remindersQueryOptions,
    enabled: options?.enabled,
  });
}

export function useRemindersArrayQuery(options?: { enabled?: boolean }) {
  return useQuery({
    ...remindersQueryOptions,
    enabled: options?.enabled,
    select: (data) =>
      Object.entries(data)
        .map(([key, reminder]) => ({ ...reminder, key }))
        .sort(
          (a, b) =>
            new Date(a.releaseDate).getTime() - new Date(b.releaseDate).getTime()
        ),
  });
}

export function useIsRemindedQuery(
  source: string,
  id: string,
  options?: { enabled?: boolean }
) {
  const key = `${source}+${id}`;
  return useQuery({
    ...remindersQueryOptions,
    enabled: options?.enabled,
    select: (data) => !!data[key],
  });
}
