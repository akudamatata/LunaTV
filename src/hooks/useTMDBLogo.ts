'use client';

/**
 * TMDB 数据获取的 TanStack Query Hook
 * 并行获取首页 Hero 所需的原生 16:9 高清 backdrop、透明 logo、简介与评分。
 */

import { useQueries } from '@tanstack/react-query';
import { useCallback } from 'react';

export interface TMDBData {
  backdrop: string | null;
  poster: string | null;
  logo: string | null;
  title: string | null;
  overview: string | null;
  rating: number | null;
  year: string | null;
  numberOfSeasons: number | null;
}

async function fetchTMDBData(
  title: string,
  year?: string,
  type?: string
): Promise<TMDBData | null> {
  const params = new URLSearchParams({ title });
  if (year) params.set('year', year);
  if (type) params.set('stype', type);

  const res = await fetch(`/api/tmdb/backdrop?${params.toString()}`);
  if (!res.ok) return null;
  const json = await res.json();
  return json?.data || null;
}

export function useTMDBHeroData(
  items: Array<{ title: string; year?: string; type?: string }>
): Record<string, TMDBData | null> {
  const combine = useCallback(
    (results: Array<{ data?: TMDBData | null }>) => {
      const map: Record<string, TMDBData | null> = {};
      items.forEach((item, index) => {
        map[item.title] = results[index]?.data || null;
      });
      return map;
    },
    [items]
  );

  return useQueries({
    queries: items.map((item) => ({
      queryKey: ['tmdb-logo', item.title, item.year, item.type],
      queryFn: () => fetchTMDBData(item.title, item.year, item.type),
      staleTime: 24 * 60 * 60 * 1000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      retry: 1,
      enabled: !!item.title,
    })),
    combine,
  });
}

export function useTMDBLogos(
  items: Array<{ title: string; year?: string; type?: string }>
): Record<string, string | null> {
  const combine = useCallback(
    (results: Array<{ data?: TMDBData | null }>) => {
      const logosMap: Record<string, string | null> = {};
      items.forEach((item, index) => {
        logosMap[item.title] = results[index]?.data?.logo || null;
      });
      return logosMap;
    },
    [items]
  );

  return useQueries({
    queries: items.map((item) => ({
      queryKey: ['tmdb-logo', item.title, item.year, item.type],
      queryFn: () => fetchTMDBData(item.title, item.year, item.type),
      staleTime: 24 * 60 * 60 * 1000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      retry: 1,
      enabled: !!item.title,
    })),
    combine,
  });
}
