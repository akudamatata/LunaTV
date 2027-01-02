/* eslint-disable @next/next/no-img-element */

'use client';

import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Film,
  Play,
  Search,
  Server,
  X,
} from 'lucide-react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { ClientCache } from '@/lib/client-cache';
import PageLayout from '@/components/PageLayout';
import type { DoubanItem, SearchResult as GlobalSearchResult } from '@/lib/types';

type Source = { key: string; name: string; api: string };
type Category = { type_id: string | number; type_name: string };
type Item = {
  id: string;
  title: string;
  poster: string;
  year: string;
  type_name?: string;
  remarks?: string;
};

type BangumiTag = { name: string };
type BangumiInfoboxValue = string | { v: string } | Array<string | { v: string }>;
type BangumiInfoboxEntry = { key: string; value: BangumiInfoboxValue };
type BangumiSubject = {
  name?: string;
  name_cn?: string;
  date?: string;
  rating?: { score?: number };
  tags?: BangumiTag[];
  infobox?: BangumiInfoboxEntry[];
  summary?: string;
};

const SECONDARY_STATE_KEY = 'source-browser:secondary-state';

interface SecondaryState {
  sortBy?: 'default' | 'title-asc' | 'title-desc' | 'year-asc' | 'year-desc';
  filterYear?: string;
  filterKeyword?: string;
}

function loadSecondaryState(): SecondaryState {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(SECONDARY_STATE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveSecondaryState(state: SecondaryState) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SECONDARY_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

const inputClass =
  'px-3.5 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70 transition-colors';

const pillBtnClass =
  'px-3.5 py-1.5 text-xs font-medium rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap';

export default function SourceBrowserPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const sourceFromUrl = searchParams.get('source') || '';
  const categoryFromUrl = searchParams.get('category') || '';
  const modeFromUrl = (searchParams.get('mode') as 'category' | 'search') || 'category';
  const queryFromUrl = searchParams.get('q') || '';

  const secondaryStateRef = useRef<SecondaryState | null>(null);
  if (secondaryStateRef.current === null) {
    secondaryStateRef.current = loadSecondaryState();
  }

  const [activeSourceKey, setActiveSourceKey] = useState(sourceFromUrl);
  const [activeCategory, setActiveCategory] = useState<string | number>(categoryFromUrl);
  const [sourceFilter, setSourceFilter] = useState('');
  const [sourcesExpanded, setSourcesExpanded] = useState(!sourceFromUrl);

  // 获取源列表
  const {
    data: sourcesData,
    isLoading: loadingSources,
    error: sourceError,
  } = useQuery({
    queryKey: ['sourceBrowser', 'sites'],
    queryFn: async () => {
      const res = await fetch('/api/source-browser/sites');
      if (res.status === 401) {
        throw new Error('登录状态已失效，请重新登录');
      }
      if (res.status === 403) {
        throw new Error('当前账号暂无可用资源站点');
      }
      if (!res.ok) throw new Error('获取源失败');
      const data = await res.json();
      return data.sources || [];
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const sources: Source[] = useMemo(() => sourcesData || [], [sourcesData]);
  const activeSource = useMemo(
    () => sources.find((s) => s.key === activeSourceKey),
    [sources, activeSourceKey]
  );

  const filteredSources = useMemo(() => {
    const kw = sourceFilter.trim().toLowerCase();
    if (!kw) return sources;
    return sources.filter(
      (s) => s.name.toLowerCase().includes(kw) || s.key.toLowerCase().includes(kw)
    );
  }, [sources, sourceFilter]);

  const updateUrlParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      });
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, pathname, router]
  );

  // 仅在选中来源站后才请求分类列表
  const {
    data: categoriesData,
    isLoading: loadingCategories,
    error: categoryError,
  } = useQuery({
    queryKey: ['sourceBrowser', 'categories', activeSourceKey],
    queryFn: async () => {
      const res = await fetch(
        `/api/source-browser/categories?source=${encodeURIComponent(activeSourceKey)}`
      );
      if (!res.ok) throw new Error('获取分类失败');
      const data = await res.json();
      return data.categories || [];
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    enabled: !!activeSourceKey,
  });

  const categories: Category[] = useMemo(() => categoriesData || [], [categoriesData]);

  // 仅在用户已选择来源站且分类已加载时，自动选中该来源站的第一个分类
  useEffect(() => {
    if (activeSourceKey && categories.length > 0 && !activeCategory) {
      setActiveCategory(categories[0].type_id);
    }
  }, [activeSourceKey, categories, activeCategory]);

  const [items, setItems] = useState<Item[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const hasMore = page < pageCount;
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const lastFetchAtRef = useRef(0);
  const autoFillInProgressRef = useRef(false);

  const [query, setQuery] = useState(queryFromUrl);
  const [mode, setMode] = useState<'category' | 'search'>(modeFromUrl);
  const [sortBy, setSortBy] = useState<
    'default' | 'title-asc' | 'title-desc' | 'year-asc' | 'year-desc'
  >(secondaryStateRef.current?.sortBy || 'default');
  const [debounceId, setDebounceId] = useState<NodeJS.Timeout | null>(null);

  const [filterKeyword, setFilterKeyword] = useState(secondaryStateRef.current?.filterKeyword || '');
  const [filterYear, setFilterYear] = useState<string>(secondaryStateRef.current?.filterYear || '');
  const [availableYears, setAvailableYears] = useState<string[]>([]);

  // 详情预览状态
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<GlobalSearchResult | null>(null);
  const [previewItem, setPreviewItem] = useState<Item | null>(null);
  const [previewDouban, setPreviewDouban] = useState<DoubanItem | null>(null);
  const [previewDoubanLoading, setPreviewDoubanLoading] = useState(false);
  const [previewDoubanId, setPreviewDoubanId] = useState<number | null>(null);
  const [previewBangumi, setPreviewBangumi] = useState<BangumiSubject | null>(null);
  const [previewBangumiLoading, setPreviewBangumiLoading] = useState(false);
  const [previewSearchPick, setPreviewSearchPick] = useState<GlobalSearchResult | null>(null);

  const handleSelectSource = (sourceKey: string) => {
    if (sourceKey === activeSourceKey) {
      // 再次点击当前源或重置
      setSourcesExpanded(false);
      return;
    }
    setActiveSourceKey(sourceKey);
    setActiveCategory('');
    setItems([]);
    setPage(1);
    setPageCount(1);
    setItemsError(null);
    setAvailableYears([]);
    setQuery('');
    setMode('category');
    setSourcesExpanded(false);
    updateUrlParams({ source: sourceKey, category: null, mode: null, q: null });
  };

  const handleClearSource = () => {
    setActiveSourceKey('');
    setActiveCategory('');
    setItems([]);
    setPage(1);
    setPageCount(1);
    setItemsError(null);
    setAvailableYears([]);
    setQuery('');
    setMode('category');
    setSourcesExpanded(true);
    updateUrlParams({ source: null, category: null, mode: null, q: null });
  };

  const fetchItems = useCallback(
    async (sourceKey: string, typeId: string | number, p = 1, append = false) => {
      if (!sourceKey || !typeId) return;
      if (append) setLoadingMore(true);
      else setLoadingItems(true);
      setItemsError(null);
      try {
        const res = await fetch(
          `/api/source-browser/list?source=${encodeURIComponent(
            sourceKey
          )}&type_id=${encodeURIComponent(String(typeId))}&page=${p}`
        );
        if (!res.ok) throw new Error('获取列表失败');
        const data = (await res.json()) as {
          items?: Item[];
          meta?: { page?: number; pagecount?: number };
        };
        const list: Item[] = data.items || [];
        setItems((prev) => (append ? [...prev, ...list] : list));
        setPage(Number(data.meta?.page || p));
        setPageCount(Number(data.meta?.pagecount || 1));
        const years = Array.from(
          new Set(list.map((i) => (i.year || '').trim()).filter(Boolean))
        );
        years.sort((a, b) => (parseInt(b) || 0) - (parseInt(a) || 0));
        setAvailableYears(years);
      } catch (e: unknown) {
        setItemsError(e instanceof Error ? e.message : '获取列表失败');
        if (!append) setItems([]);
        setPage(1);
        setPageCount(1);
        setAvailableYears([]);
      } finally {
        if (append) setLoadingMore(false);
        else setLoadingItems(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeSourceKey && activeCategory && mode === 'category') {
      setItems([]);
      setPage(1);
      setPageCount(1);
      fetchItems(activeSourceKey, activeCategory, 1, false);
    }
  }, [activeSourceKey, activeCategory, mode, fetchItems]);

  const fetchSearch = useCallback(
    async (sourceKey: string, q: string, p = 1, append = false) => {
      if (!sourceKey || !q) return;
      if (append) setLoadingMore(true);
      else setLoadingItems(true);
      setItemsError(null);
      try {
        const res = await fetch(
          `/api/source-browser/search?source=${encodeURIComponent(
            sourceKey
          )}&q=${encodeURIComponent(q)}&page=${p}`
        );
        if (!res.ok) throw new Error('搜索失败');
        const data = (await res.json()) as {
          items?: Item[];
          meta?: { page?: number; pagecount?: number };
        };
        const list: Item[] = data.items || [];
        setItems((prev) => (append ? [...prev, ...list] : list));
        setPage(Number(data.meta?.page || p));
        setPageCount(Number(data.meta?.pagecount || 1));
        const years = Array.from(
          new Set(list.map((i) => (i.year || '').trim()).filter(Boolean))
        );
        years.sort((a, b) => (parseInt(b) || 0) - (parseInt(a) || 0));
        setAvailableYears(years);
      } catch (e: unknown) {
        setItemsError(e instanceof Error ? e.message : '搜索失败');
        if (!append) setItems([]);
        setPage(1);
        setPageCount(1);
        setAvailableYears([]);
      } finally {
        if (append) setLoadingMore(false);
        else setLoadingItems(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeSourceKey && mode === 'search' && query.trim()) {
      setItems([]);
      setPage(1);
      setPageCount(1);
      fetchSearch(activeSourceKey, query.trim(), 1, false);
    }
  }, [activeSourceKey, mode, query, fetchSearch]);

  useEffect(() => {
    saveSecondaryState({ sortBy, filterYear, filterKeyword });
  }, [sortBy, filterYear, filterKeyword]);

  useEffect(() => {
    if (!activeSourceKey || !loadMoreRef.current) return;
    const el = loadMoreRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          const now = Date.now();
          const intervalOk = now - lastFetchAtRef.current > 700;
          if (!loadingItems && !loadingMore && hasMore && activeSourceKey && intervalOk) {
            lastFetchAtRef.current = now;
            const next = page + 1;
            if (mode === 'search' && query.trim()) {
              fetchSearch(activeSourceKey, query.trim(), next, true);
            } else if (mode === 'category' && activeCategory) {
              fetchItems(activeSourceKey, activeCategory, next, true);
            }
          }
        }
      },
      { root: null, rootMargin: '200px', threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    loadingItems,
    loadingMore,
    hasMore,
    page,
    mode,
    activeSourceKey,
    activeCategory,
    query,
    fetchItems,
    fetchSearch,
  ]);

  useEffect(() => {
    if (!activeSourceKey) return;
    const tryAutoFill = async () => {
      if (autoFillInProgressRef.current) return;
      if (!loadMoreRef.current) return;
      if (loadingItems || loadingMore || !hasMore) return;
      const sentinel = loadMoreRef.current.getBoundingClientRect();
      if (sentinel.top > window.innerHeight + 100) return;

      autoFillInProgressRef.current = true;
      try {
        let iterations = 0;
        while (iterations < 4) {
          if (!hasMore) break;
          const now = Date.now();
          if (now - lastFetchAtRef.current <= 400) break;
          lastFetchAtRef.current = now;
          const next = page + iterations + 1;
          if (mode === 'search' && query.trim()) {
            await fetchSearch(activeSourceKey, query.trim(), next, true);
          } else if (mode === 'category' && activeCategory) {
            await fetchItems(activeSourceKey, activeCategory, next, true);
          } else {
            break;
          }
          iterations++;
          if (!loadMoreRef.current) break;
          const rect = loadMoreRef.current.getBoundingClientRect();
          if (rect.top > window.innerHeight + 100) break;
        }
      } finally {
        autoFillInProgressRef.current = false;
      }
    };

    const id = setTimeout(tryAutoFill, 50);
    return () => clearTimeout(id);
  }, [
    items,
    page,
    pageCount,
    hasMore,
    loadingItems,
    loadingMore,
    mode,
    activeSourceKey,
    activeCategory,
    query,
    fetchItems,
    fetchSearch,
  ]);

  const filteredAndSorted = useMemo(() => {
    let arr = [...items];
    if (filterKeyword.trim()) {
      const kw = filterKeyword.trim().toLowerCase();
      arr = arr.filter(
        (i) =>
          (i.title || '').toLowerCase().includes(kw) ||
          (i.remarks || '').toLowerCase().includes(kw)
      );
    }
    if (filterYear) {
      arr = arr.filter((i) => (i.year || '').trim() === filterYear);
    }
    switch (sortBy) {
      case 'title-asc':
        return arr.sort((a, b) => a.title.localeCompare(b.title));
      case 'title-desc':
        return arr.sort((a, b) => b.title.localeCompare(a.title));
      case 'year-asc':
        return arr.sort((a, b) => (parseInt(a.year) || 0) - (parseInt(b.year) || 0));
      case 'year-desc':
        return arr.sort((a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0));
      default:
        return arr;
    }
  }, [items, sortBy, filterKeyword, filterYear]);

  const fetchDoubanDetails = async (doubanId: number) => {
    try {
      setPreviewDoubanLoading(true);
      setPreviewDouban(null);
      const keyRaw = `douban-details-id=${doubanId}`;
      const cached = (await ClientCache.get(keyRaw)) as DoubanItem | null;
      if (cached) {
        setPreviewDouban(cached);
        return;
      }

      const fallback = await fetch(
        `/api/douban/details?id=${encodeURIComponent(String(doubanId))}`
      );
      if (fallback.ok) {
        const dbData = (await fallback.json()) as
          | { code: number; message: string; data?: DoubanItem }
          | DoubanItem;
        const normalized = (dbData as { data?: DoubanItem }).data || (dbData as DoubanItem);
        setPreviewDouban(normalized);
        try {
          await ClientCache.set(keyRaw, normalized, 14400);
        } catch {
          // ignore
        }
      } else {
        setPreviewDouban(null);
      }
    } catch {
      // ignore
    } finally {
      setPreviewDoubanLoading(false);
    }
  };

  const isBangumiId = (id: number): boolean => id > 0 && id.toString().length === 6;

  const fetchBangumiDetails = async (bangumiId: number) => {
    try {
      setPreviewBangumiLoading(true);
      setPreviewBangumi(null);
      const res = await fetch(`/api/proxy/bangumi?path=v0/subjects/${bangumiId}`);
      if (res.ok) {
        const data = (await res.json()) as BangumiSubject;
        setPreviewBangumi(data);
      }
    } catch {
      // ignore
    } finally {
      setPreviewBangumiLoading(false);
    }
  };

  const openPreview = async (item: Item) => {
    if (!activeSourceKey) return;
    setPreviewItem(item);
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewData(null);
    setPreviewDouban(null);
    setPreviewDoubanId(null);
    setPreviewBangumi(null);
    setPreviewSearchPick(null);
    try {
      const res = await fetch(
        `/api/detail?source=${encodeURIComponent(activeSourceKey)}&id=${encodeURIComponent(
          item.id
        )}`
      );
      if (!res.ok) throw new Error('获取详情失败');
      const data = (await res.json()) as GlobalSearchResult;
      setPreviewData(data);

      let dId: number | null = data?.douban_id ? Number(data.douban_id) : null;
      if (!dId) {
        const normalize = (s: string) => (s || '').replace(/\s+/g, '').toLowerCase();
        const variants = Array.from(
          new Set([item.title, (item.title || '').replace(/\s+/g, '')])
        ).filter(Boolean) as string[];

        for (const v of variants) {
          try {
            const searchRes = await fetch(
              `/api/search/one?resourceId=${encodeURIComponent(
                activeSourceKey
              )}&q=${encodeURIComponent(v)}`
            );
            if (!searchRes.ok) continue;
            const payload = (await searchRes.json()) as {
              results?: GlobalSearchResult[];
            };
            const list: GlobalSearchResult[] = payload.results || [];
            const tNorm = normalize(item.title);
            const matchStrict = list.find(
              (r) =>
                normalize(r.title) === tNorm &&
                (!item.year ||
                  (r.year &&
                    String(r.year).toLowerCase() === String(item.year).toLowerCase())) &&
                r.douban_id
            );
            const matchTitleOnly = list.find(
              (r) => normalize(r.title) === tNorm && r.douban_id
            );
            const pick = matchStrict || matchTitleOnly || null;
            if (pick && pick.douban_id) {
              dId = Number(pick.douban_id);
              setPreviewSearchPick(pick);
              break;
            }
          } catch {
            // ignore
          }
        }
      }
      if (dId && dId > 0) {
        setPreviewDoubanId(dId);
        if (isBangumiId(dId)) {
          await fetchBangumiDetails(dId);
        } else {
          await fetchDoubanDetails(dId);
        }
      }
    } catch (e: unknown) {
      setPreviewError(e instanceof Error ? e.message : '获取详情失败');
    } finally {
      setPreviewLoading(false);
    }
  };

  const goPlay = (item: Item) => {
    const params = new URLSearchParams();
    params.set('source', activeSourceKey);
    params.set('id', item.id);
    const mergedTitle = (previewData?.title || item.title || '').toString();
    const mergedYear = (previewData?.year || item.year || '').toString();
    if (mergedTitle) params.set('title', mergedTitle);
    if (mergedYear) params.set('year', mergedYear);
    if (previewDoubanId) params.set('douban_id', String(previewDoubanId));
    params.set('prefer', 'true');
    router.push(`/play?${params.toString()}`);
  };

  return (
    <PageLayout activePath="/source-browser">
      <div className="max-w-7xl mx-auto space-y-5 pt-6 sm:pt-8 md:pt-10 pb-36 md:pb-safe-bottom">
        {/* 极简 Apple 页头 */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
              源浏览器
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-white/50">
              选择来源站后按分类或关键词直览站点片库
            </p>
          </div>
          {sources.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.07] text-xs text-gray-600 dark:text-white/65 tabular-nums">
                <Server className="w-3.5 h-3.5 text-gray-400 dark:text-white/45" />
                {sources.length} 个来源站
              </span>
              {activeSource && (
                <button type="button" onClick={handleClearSource} className={pillBtnClass}>
                  取消选择
                </button>
              )}
            </div>
          )}
        </div>

        {/* 来源站选择器（可过滤、可折叠） */}
        <div className="rounded-2xl bg-white/80 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] backdrop-blur-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.05] dark:border-white/[0.06]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-sm font-medium text-gray-900 dark:text-white">
                来源站
              </span>
              {activeSource ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-950 text-xs font-medium">
                  {activeSource.name}
                </span>
              ) : (
                <span className="text-xs text-gray-400 dark:text-white/40">
                  未选择
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {sourcesExpanded && sources.length > 8 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-gray-400 dark:text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value)}
                    placeholder="筛选来源站..."
                    className="w-36 sm:w-48 pl-8 pr-3 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-black/[0.02] dark:bg-white/[0.04] text-xs text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70 transition-colors"
                  />
                </div>
              )}
              {activeSource && (
                <button
                  type="button"
                  onClick={() => setSourcesExpanded((v) => !v)}
                  className={pillBtnClass}
                >
                  {sourcesExpanded ? (
                    <>
                      收起列表
                      <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      切换来源
                      <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {sourcesExpanded && (
            <div className="p-4 sm:p-5">
              {loadingSources ? (
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 dark:text-white/50">
                  <span className="w-4 h-4 border-2 border-gray-300 border-t-gray-900 dark:border-white/20 dark:border-t-white rounded-full animate-spin" />
                  正在加载来源站...
                </div>
              ) : sourceError ? (
                <div className="flex items-center gap-2 text-xs sm:text-sm text-rose-600 dark:text-rose-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                  {sourceError instanceof Error ? sourceError.message : '获取源失败'}
                </div>
              ) : filteredSources.length === 0 ? (
                <div className="text-center py-6 text-xs sm:text-sm text-gray-400 dark:text-white/40">
                  {sourceFilter ? '未匹配到相关来源站' : '暂无可用来源站'}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {filteredSources.map((s) => {
                    const isSelected = activeSourceKey === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => handleSelectSource(s.key)}
                        className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-colors duration-150 ${
                          isSelected
                            ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-950'
                            : 'bg-black/[0.04] dark:bg-white/[0.05] text-gray-700 dark:text-white/75 border border-black/[0.06] dark:border-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 未选择来源站时的零请求空态 */}
        {!activeSource ? (
          <div className="rounded-2xl bg-white/60 dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] px-6 py-16 text-center">
            <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] flex items-center justify-center">
              <Server className="w-5 h-5 text-gray-400 dark:text-white/45" />
            </div>
            <h2 className="text-base font-medium text-gray-900 dark:text-white">
              请先选择一个来源站
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-gray-500 dark:text-white/45 max-w-sm mx-auto">
              未选择来源站前不会请求任何分类或片单数据，点击上方任意来源站即可开始浏览。
            </p>
          </div>
        ) : (
          /* 一体化浏览工作区 */
          <div className="space-y-5">
            {/* 工具栏 + 分类区 */}
            <div className="rounded-2xl bg-white/80 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] backdrop-blur-xl divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {/* 搜索与二级筛选 */}
              <div className="p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-gray-400 dark:text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      value={query}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuery(val);
                        if (debounceId) clearTimeout(debounceId);
                        const id = setTimeout(() => {
                          const newMode = val.trim() ? 'search' : 'category';
                          setMode(newMode);
                          updateUrlParams({
                            mode: newMode === 'search' ? 'search' : null,
                            q: val.trim() || null,
                          });
                          if (val.trim()) {
                            fetchSearch(activeSourceKey, val.trim(), 1);
                          } else if (activeCategory) {
                            fetchItems(activeSourceKey, activeCategory, 1);
                          }
                        }, 500);
                        setDebounceId(id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const newMode = query.trim() ? 'search' : 'category';
                          setMode(newMode);
                          updateUrlParams({
                            mode: newMode === 'search' ? 'search' : null,
                            q: query.trim() || null,
                          });
                        }
                      }}
                      placeholder={`在 ${activeSource.name} 内搜索影片关键词，清空恢复分类浏览`}
                      className={`${inputClass} w-full pl-10`}
                    />
                  </div>
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setMode('category');
                        updateUrlParams({ mode: null, q: null });
                        if (activeCategory) fetchItems(activeSourceKey, activeCategory, 1);
                      }}
                      className={pillBtnClass}
                    >
                      清除
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as
                          | 'default'
                          | 'title-asc'
                          | 'title-desc'
                          | 'year-asc'
                          | 'year-desc'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#16181e] text-xs text-gray-800 dark:text-white/85 focus:outline-none focus:border-sky-400/70"
                    title="排序"
                  >
                    <option value="default">默认排序</option>
                    <option value="title-asc">标题 A→Z</option>
                    <option value="title-desc">标题 Z→A</option>
                    <option value="year-desc">年份降序</option>
                    <option value="year-asc">年份升序</option>
                  </select>

                  <select
                    value={filterYear}
                    onChange={(e) => setFilterYear(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#16181e] text-xs text-gray-800 dark:text-white/85 focus:outline-none focus:border-sky-400/70"
                    title="年份"
                  >
                    <option value="">全部年份</option>
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>

                  <input
                    value={filterKeyword}
                    onChange={(e) => setFilterKeyword(e.target.value)}
                    placeholder="过滤当前页（标题/备注）"
                    className="flex-1 min-w-[160px] max-w-xs px-3 py-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-xs text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70"
                  />

                  <span className="ml-auto text-xs text-gray-400 dark:text-white/40 tabular-nums">
                    {mode === 'search' ? '站内搜索' : `${categories.length} 个分类`}
                  </span>
                </div>
              </div>

              {/* 分类胶囊条 */}
              {mode === 'category' && (
                <div className="p-4 sm:p-5">
                  {loadingCategories ? (
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 dark:text-white/50">
                      <span className="w-4 h-4 border-2 border-gray-300 border-t-gray-900 dark:border-white/20 dark:border-t-white rounded-full animate-spin" />
                      加载分类中...
                    </div>
                  ) : categoryError ? (
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-rose-600 dark:text-rose-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                      {categoryError instanceof Error ? categoryError.message : '获取分类失败'}
                    </div>
                  ) : categories.length === 0 ? (
                    <div className="text-xs sm:text-sm text-gray-400 dark:text-white/40">
                      该来源站暂无分类
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {categories.map((c) => {
                        const isSelected = String(activeCategory) === String(c.type_id);
                        return (
                          <button
                            key={String(c.type_id)}
                            type="button"
                            onClick={() => {
                              setActiveCategory(c.type_id);
                              updateUrlParams({ category: String(c.type_id) });
                            }}
                            className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-colors duration-150 ${
                              isSelected
                                ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-950'
                                : 'bg-black/[0.04] dark:bg-white/[0.05] text-gray-600 dark:text-white/65 border border-black/[0.05] dark:border-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-gray-900 dark:hover:text-white'
                            }`}
                          >
                            {c.type_name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 影片海报网格 */}
            <div>
              {loadingItems ? (
                <div className="grid gap-4 grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="space-y-2 animate-pulse">
                      <div className="aspect-[2/3] rounded-xl bg-black/[0.06] dark:bg-white/[0.06]" />
                      <div className="h-3.5 w-3/4 rounded bg-black/[0.06] dark:bg-white/[0.06]" />
                    </div>
                  ))}
                </div>
              ) : itemsError ? (
                <div className="rounded-2xl bg-white/60 dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] px-6 py-12 text-center text-sm text-rose-600 dark:text-rose-400">
                  {itemsError}
                </div>
              ) : filteredAndSorted.length === 0 ? (
                <div className="rounded-2xl bg-white/60 dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.06] px-6 py-14 text-center">
                  <Film className="w-8 h-8 mx-auto mb-2.5 text-gray-300 dark:text-white/25" />
                  <p className="text-sm text-gray-500 dark:text-white/45">暂无匹配内容</p>
                </div>
              ) : (
                <>
                  <div className="grid gap-4 grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {filteredAndSorted.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => openPreview(item)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') openPreview(item);
                        }}
                        className="group cursor-pointer space-y-2"
                      >
                        <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-black/[0.05] dark:bg-white/[0.05] ring-1 ring-black/[0.06] dark:ring-white/[0.08] transition-transform duration-300 group-hover:scale-[1.02]">
                          {item.poster ? (
                            <img
                              src={item.poster}
                              alt={item.title}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 dark:text-white/30">
                              <Film className="w-7 h-7 mb-1 opacity-60" />
                              <span className="text-[11px]">无封面</span>
                            </div>
                          )}

                          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

                          {item.year && (
                            <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-medium text-white tabular-nums">
                              {item.year}
                            </span>
                          )}

                          {item.remarks && (
                            <span className="absolute bottom-2 left-2 right-2 truncate px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] text-white/90 w-fit max-w-[calc(100%-16px)]">
                              {item.remarks}
                            </span>
                          )}
                        </div>

                        <div className="px-0.5">
                          <div className="text-xs sm:text-sm font-medium text-gray-900 dark:text-white/90 line-clamp-1 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                            {item.title}
                          </div>
                          {item.type_name && (
                            <div className="text-[11px] text-gray-400 dark:text-white/40 truncate mt-0.5">
                              {item.type_name}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 底部加载哨兵 */}
                  <div ref={loadMoreRef} className="mt-8 flex items-center justify-center py-4">
                    {loadingMore ? (
                      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-xs text-gray-600 dark:text-white/65">
                        <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        加载更多...
                      </div>
                    ) : hasMore ? (
                      <span className="text-xs text-gray-400 dark:text-white/35">
                        向下滚动加载更多
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-white/35 tabular-nums">
                        已显示全部 {filteredAndSorted.length} 项
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Apple 影院详情预览弹窗 */}
        {previewOpen && (
          <div
            className="fixed inset-0 z-1000 flex items-center justify-center bg-black/60 backdrop-blur-md px-3 py-6 sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewOpen(false)}
          >
            <div
              className="w-full max-w-4xl bg-white/95 dark:bg-[#111216]/95 backdrop-blur-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] md:max-h-[88vh] border border-black/[0.08] dark:border-white/[0.1]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 顶栏 */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.07] shrink-0">
                <div className="min-w-0 flex-1 pr-3">
                  <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white truncate">
                    {previewItem?.title || '详情预览'}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                    来源：{activeSource?.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors shrink-0"
                  title="关闭"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 内容区 */}
              <div className="p-5 sm:p-6 overflow-y-auto flex-1">
                {previewLoading ? (
                  <div className="flex flex-col items-center justify-center py-14 gap-3">
                    <span className="w-7 h-7 border-2 border-gray-300 border-t-gray-900 dark:border-white/20 dark:border-t-white rounded-full animate-spin" />
                    <span className="text-xs sm:text-sm text-gray-500 dark:text-white/50">
                      加载详情中...
                    </span>
                  </div>
                ) : previewError ? (
                  <div className="py-10 text-center text-sm text-rose-600 dark:text-rose-400">
                    {previewError}
                  </div>
                ) : !previewData ? (
                  <div className="py-10 text-center text-sm text-gray-400 dark:text-white/40">
                    暂无详情信息
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
                    <div className="md:col-span-1">
                      {previewItem?.poster ? (
                        <div className="rounded-xl overflow-hidden ring-1 ring-black/[0.08] dark:ring-white/[0.1] max-w-[190px] mx-auto md:max-w-none">
                          <img
                            src={previewItem.poster}
                            alt={previewItem.title}
                            className="w-full aspect-[2/3] object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-full max-w-[190px] mx-auto md:max-w-none aspect-[2/3] rounded-xl bg-black/[0.04] dark:bg-white/[0.04] flex items-center justify-center text-gray-400 dark:text-white/30">
                          <Film className="w-10 h-10 opacity-50" />
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-2 space-y-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                          {previewData.title || previewItem?.title}
                        </h4>
                        {previewDouban?.rate && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            豆瓣 {previewDouban.rate}
                          </span>
                        )}
                        {!previewDouban?.rate && previewBangumi?.rating?.score && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                            Bangumi {previewBangumi.rating.score}
                          </span>
                        )}
                        {previewDouban?.id && (
                          <a
                            href={`https://movie.douban.com/subject/${previewDouban.id}/`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            豆瓣
                          </a>
                        )}
                        {!previewDouban?.id && previewBangumi && previewDoubanId && (
                          <a
                            href={`https://bgm.tv/subject/${previewDoubanId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Bangumi
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {(previewData.year || previewItem?.year) && (
                          <span className="px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-gray-600 dark:text-white/70 tabular-nums">
                            {previewData.year || previewItem?.year}
                          </span>
                        )}
                        {previewItem?.type_name && (
                          <span className="px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-gray-600 dark:text-white/70">
                            {previewItem.type_name}
                          </span>
                        )}
                        {previewData.class && (
                          <span className="px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-gray-600 dark:text-white/70">
                            {previewData.class}
                          </span>
                        )}
                      </div>

                      {(() => {
                        const desc =
                          (previewData?.desc && previewData.desc.trim()) ||
                          (previewSearchPick?.desc && String(previewSearchPick.desc).trim()) ||
                          (previewItem?.remarks && previewItem.remarks.trim());
                        return desc ? (
                          <div className="rounded-xl p-3.5 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] text-xs sm:text-sm text-gray-700 dark:text-white/75 leading-relaxed max-h-36 overflow-y-auto whitespace-pre-line">
                            {desc}
                          </div>
                        ) : null;
                      })()}

                      {previewDoubanLoading && !previewBangumiLoading && (
                        <div className="text-xs text-gray-400 dark:text-white/40">
                          正在匹配豆瓣信息...
                        </div>
                      )}

                      {previewDouban && (
                        <div className="space-y-1.5 text-xs text-gray-600 dark:text-white/65 pt-1">
                          {previewDouban.directors && previewDouban.directors.length > 0 && (
                            <div>导演：{previewDouban.directors.join('、')}</div>
                          )}
                          {previewDouban.cast && previewDouban.cast.length > 0 && (
                            <div>
                              主演：{previewDouban.cast.slice(0, 8).join('、')}
                              {previewDouban.cast.length > 8 ? '…' : ''}
                            </div>
                          )}
                          {previewDouban.first_aired && (
                            <div>首播/上映：{previewDouban.first_aired}</div>
                          )}
                          {previewDouban.plot_summary && (
                            <p className="text-gray-500 dark:text-white/55 leading-relaxed pt-1">
                              {previewDouban.plot_summary}
                            </p>
                          )}
                        </div>
                      )}

                      {previewBangumiLoading && (
                        <div className="text-xs text-gray-400 dark:text-white/40">
                          正在匹配 Bangumi 信息...
                        </div>
                      )}

                      {previewBangumi && (
                        <div className="space-y-1.5 text-xs text-gray-600 dark:text-white/65 pt-1">
                          {previewBangumi.date && <div>首播：{previewBangumi.date}</div>}
                          {previewBangumi.summary && (
                            <p className="text-gray-500 dark:text-white/55 leading-relaxed">
                              {previewBangumi.summary}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 底部操作栏 */}
              <div className="px-5 py-4 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className={pillBtnClass}
                >
                  关闭
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (previewItem) goPlay(previewItem);
                  }}
                  className="px-5 py-2 rounded-full text-xs sm:text-sm font-semibold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 transition-colors inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  立即播放
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
