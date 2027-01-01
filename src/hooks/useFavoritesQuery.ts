'use client';

/**
 * 收藏查询的 TanStack Query Hook
 *
 * 所有 Hook 共享同一个 ['favorites'] queryKey，通过 select 派生视图，
 * 避免每张卡片各自重复请求 /api/favorites。
 */

import { useQuery, queryOptions } from '@tanstack/react-query';
import type { Favorite } from '@/lib/types';

export const favoritesQueryOptions = queryOptions({
  queryKey: ['favorites'] as const,
  queryFn: async (): Promise<Record<string, Favorite>> => {
    const response = await fetch('/api/favorites');

    if (!response.ok) {
      throw new Error(`Failed to fetch favorites: ${response.status}`);
    }

    return (await response.json()) as Record<string, Favorite>;
  },
  staleTime: 5 * 60 * 1000,
  gcTime: 10 * 60 * 1000,
  retry: 1,
});

export function useFavoritesQuery(options?: { enabled?: boolean }) {
  return useQuery({
    ...favoritesQueryOptions,
    enabled: options?.enabled,
  });
}

export function useFavoritesArrayQuery(options?: { enabled?: boolean }) {
  return useQuery({
    ...favoritesQueryOptions,
    enabled: options?.enabled,
    select: (data) =>
      Object.entries(data)
        .map(([key, favorite]) => ({ ...favorite, key }))
        .sort((a, b) => b.save_time - a.save_time),
  });
}

export function useIsFavoritedQuery(
  source: string,
  id: string,
  options?: { enabled?: boolean }
) {
  const key = `${source}+${id}`;
  return useQuery({
    ...favoritesQueryOptions,
    enabled: options?.enabled,
    select: (data) => !!data[key],
  });
}
