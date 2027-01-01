/* eslint-disable react-hooks/exhaustive-deps, no-console */

'use client';

import { infiniteQueryOptions, useInfiniteQuery } from '@tanstack/react-query';
import { ChevronUp, Filter, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getShortDramaCategories,
  getShortDramaList,
} from '@/lib/shortdrama.client';
import { cleanExpiredCache } from '@/lib/shortdrama-cache';
import { ShortDramaCategory } from '@/lib/types';

import PageLayout from '@/components/PageLayout';
import ShortDramaCard from '@/components/ShortDramaCard';
import VirtualGrid from '@/components/VirtualGrid';

const PAGE_SIZE = 20;

// Query Options 工厂函数
// 注意：上游 API 不支持搜索，搜索只在已加载的数据里本地过滤，不参与 queryKey
const shortDramaListOptions = (selectedCategory: number | null) =>
  infiniteQueryOptions({
    queryKey: ['shortdramas', selectedCategory],
    queryFn: async ({ pageParam = 1 }) => {
      if (selectedCategory) {
        return await getShortDramaList(selectedCategory, pageParam, PAGE_SIZE);
      }
      return { list: [], hasMore: false };
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.hasMore ? allPages.length + 1 : undefined;
    },
    enabled: !!selectedCategory,
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });

export default function ShortDramaPage() {
  const [categories, setCategories] = useState<ShortDramaCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [useVirtualization, setUseVirtualization] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('useShortDramaVirtualization');
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });

  // 使用 useInfiniteQuery 替代手动状态管理
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useInfiniteQuery(shortDramaListOptions(selectedCategory));

  // 扁平化所有页面的数据
  const allDramas = useMemo(
    () => data?.pages.flatMap((page) => page.list) ?? [],
    [data],
  );

  // 本地搜索：只在当前分类已加载的数据里按名称过滤
  const trimmedQuery = searchQuery.trim();
  const isSearchMode = trimmedQuery.length > 0;
  const filteredDramas = useMemo(() => {
    if (!isSearchMode) return allDramas;
    const keyword = trimmedQuery.toLowerCase();
    return allDramas.filter((drama) =>
      drama.name?.toLowerCase().includes(keyword),
    );
  }, [allDramas, isSearchMode, trimmedQuery]);

  // 加载完成后如果当前分类是空的，自动跳到下一个有内容的分类
  useEffect(() => {
    if (
      isLoading ||
      isSearchMode ||
      !selectedCategory ||
      categories.length === 0
    )
      return;
    if (data && allDramas.length === 0) {
      const currentIndex = categories.findIndex(
        (c) => c.type_id === selectedCategory,
      );
      const next = categories[currentIndex + 1];
      if (next) {
        setSelectedCategory(next.type_id);
      }
    }
  }, [isLoading, data, allDramas, selectedCategory, categories, isSearchMode]);

  const observer = useRef<IntersectionObserver | undefined>(undefined);
  const lastDramaElementRef = useCallback(
    (node: HTMLDivElement) => {
      if (useVirtualization) return;
      if (isLoading) return;
      if (observer.current) observer.current.disconnect();
      // 搜索时不自动翻页，避免为了凑结果连续请求上游
      if (isSearchMode) return;
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      });
      if (node) observer.current.observe(node);
    },
    [
      isLoading,
      hasNextPage,
      isFetchingNextPage,
      useVirtualization,
      fetchNextPage,
      isSearchMode,
    ],
  );

  // 获取分类列表
  useEffect(() => {
    cleanExpiredCache().catch(console.error);

    const fetchCategories = async () => {
      const cats = await getShortDramaCategories();
      setCategories(cats);
      if (cats.length > 0 && !selectedCategory) {
        setSelectedCategory(cats[0].type_id);
      }
    };
    fetchCategories();
  }, []);

  // 监听滚动位置，控制返回顶部按钮显示
  useEffect(() => {
    const getScrollTop = () => {
      return document.body.scrollTop || 0;
    };

    let isRunning = false;
    const checkScrollPosition = () => {
      if (!isRunning) return;

      const scrollTop = getScrollTop();
      const shouldShow = scrollTop > 300;
      setShowBackToTop(shouldShow);

      requestAnimationFrame(checkScrollPosition);
    };

    isRunning = true;
    checkScrollPosition();

    const handleScroll = () => {
      const scrollTop = getScrollTop();
      setShowBackToTop(scrollTop > 300);
    };

    document.body.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      isRunning = false;
      document.body.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // 处理搜索
  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  // 返回顶部功能
  const scrollToTop = () => {
    try {
      document.body.scrollTo({
        top: 0,
        behavior: 'smooth',
      });
    } catch {
      document.body.scrollTop = 0;
    }
  };

  const toggleVirtualization = () => {
    const newValue = !useVirtualization;
    setUseVirtualization(newValue);
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'useShortDramaVirtualization',
        JSON.stringify(newValue),
      );
    }
  };

  return (
    <PageLayout activePath='/shortdrama'>
      <div className='min-h-screen pt-6 sm:pt-8 md:pt-10 pb-40 md:pb-safe-bottom'>
        <div className=''>
          {/* 页面标题 */}
          <div className='mb-6'>
            <h1 className='text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white'>
              短剧频道
            </h1>
            <p className='mt-1.5 text-sm text-gray-500 dark:text-white/50'>
              精彩短剧，一刷到底
            </p>
          </div>

          {/* 搜索栏 */}
          <div className='mb-6'>
            <div className='relative group'>
              <Search className='absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-white/40 transition-colors group-focus-within:text-gray-700 dark:group-focus-within:text-white/80' />
              <input
                type='text'
                placeholder='搜索短剧名称...'
                className='w-full rounded-xl border border-black/[0.08] bg-black/[0.03] pl-10 pr-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-black/20 dark:bg-white/[0.05] dark:text-white dark:placeholder-white/35 dark:border-white/[0.08] dark:focus:border-white/25 transition-colors duration-200'
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
          </div>

          {/* 分类筛选 */}
          {categories.length > 0 && (
            <div className='mb-6'>
              <div className='flex items-center gap-2 mb-3.5'>
                <Filter className='h-4 w-4 text-gray-500 dark:text-white/50' strokeWidth={1.75} />
                <span className='text-sm font-medium text-gray-900 dark:text-white/90'>
                  分类筛选
                </span>
                <div className='flex-1'></div>
                <span className='text-xs px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-gray-500 dark:text-white/50 tabular-nums'>
                  {categories.length} 个分类
                </span>
              </div>
              <div className='flex flex-wrap gap-2'>
                {categories.map((category) => (
                  <button
                    key={category.type_id}
                    onClick={() => setSelectedCategory(category.type_id)}
                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-200 ${
                      selectedCategory === category.type_id
                        ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-950'
                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-gray-600 dark:text-white/65 border border-black/[0.06] dark:border-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{category.type_name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 虚拟化开关 */}
          <div className='flex justify-end mb-4'>
            <label className='flex items-center gap-2.5 cursor-pointer select-none group'>
              <span className='text-xs font-medium text-gray-500 dark:text-white/50 group-hover:text-gray-900 dark:group-hover:text-white/80 transition-colors'>
                虚拟滑动
              </span>
              <div className='relative'>
                <input
                  type='checkbox'
                  className='sr-only peer'
                  checked={useVirtualization}
                  onChange={toggleVirtualization}
                />
                <div className='w-9 h-5 bg-black/15 rounded-full peer-checked:bg-gray-900 transition-colors duration-200 dark:bg-white/15 dark:peer-checked:bg-white'></div>
                <div className='absolute top-0.5 left-0.5 w-4 h-4 bg-white dark:bg-gray-950 rounded-full transition-transform duration-200 peer-checked:translate-x-4 shadow-sm'></div>
              </div>
            </label>
          </div>

          {/* 短剧网格 */}
          {useVirtualization ? (
            <VirtualGrid
              items={filteredDramas}
              className='grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
              rowGapClass='pb-4'
              estimateRowHeight={280}
              endReached={() => {
                // 搜索时不自动翻页，由用户点击"加载更多"
                if (!isSearchMode && hasNextPage && !isFetchingNextPage) {
                  fetchNextPage();
                }
              }}
              endReachedThreshold={3}
              restoreKey={`shortdrama:cat:${selectedCategory ?? ''}${isSearchMode ? `:search:${trimmedQuery}` : ''}`}
              renderItem={(drama, index) => (
                <ShortDramaCard drama={drama} priority={index < 30} />
              )}
            />
          ) : (
            <div className='grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'>
              {filteredDramas.map((drama, index) => (
                <div
                  key={`${drama.id}-${index}`}
                  ref={
                    index === filteredDramas.length - 1
                      ? lastDramaElementRef
                      : null
                  }
                >
                  <ShortDramaCard drama={drama} />
                </div>
              ))}
            </div>
          )}

          {/* 加载状态 */}
          {(isLoading || isFetchingNextPage) && (
            <div className='mt-8'>
              <div className='flex justify-center mb-6'>
                <div className='flex items-center gap-2.5 px-5 py-2.5 bg-black/[0.04] dark:bg-white/[0.06] rounded-full border border-black/[0.06] dark:border-white/[0.08]'>
                  <div className='animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-gray-900 dark:border-white/20 dark:border-t-white'></div>
                  <span className='text-sm text-gray-600 dark:text-white/70'>
                    加载更多短剧...
                  </span>
                </div>
              </div>
              <div className='grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'>
                {Array.from({ length: 12 }).map((_, index) => (
                  <div key={index} className='relative overflow-hidden'>
                    <div className='aspect-[2/3] w-full rounded-lg bg-linear-to-br from-gray-100 via-gray-200 to-gray-100 dark:from-gray-800 dark:via-gray-700 dark:to-gray-800'>
                      <div className='absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-linear-to-r from-transparent via-white/20 to-transparent'></div>
                    </div>
                    <div className='mt-2 h-4 rounded bg-linear-to-r from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700 relative overflow-hidden'>
                      <div className='absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-linear-to-r from-transparent via-white/20 to-transparent'></div>
                    </div>
                    <div className='mt-1 h-3 w-2/3 rounded bg-linear-to-r from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700 relative overflow-hidden'>
                      <div className='absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-linear-to-r from-transparent via-white/20 to-transparent'></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 搜索范围提示：仅搜索已加载内容，可手动加载更多 */}
          {isSearchMode && !isLoading && hasNextPage && (
            <div className='flex flex-col items-center gap-3 mt-6 text-center'>
              <p className='text-xs sm:text-sm text-gray-600 dark:text-gray-400'>
                仅搜索当前分类已加载的 {allDramas.length}{' '}
                部短剧，找不到可以加载更多后再搜
              </p>
              <button
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className='px-5 py-2 rounded-full text-sm font-medium bg-gray-900 text-white dark:bg-white dark:text-gray-950 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity'
              >
                {isFetchingNextPage ? '加载中...' : '加载更多'}
              </button>
            </div>
          )}

          {/* 无更多数据提示 */}
          {!isLoading && !hasNextPage && filteredDramas.length > 0 && (
            <div className='flex justify-center mt-10 py-6'>
              <p className='text-xs text-gray-400 dark:text-white/40 tabular-nums'>
                已显示全部 {filteredDramas.length} 部短剧
              </p>
            </div>
          )}

          {/* 无搜索结果 */}
          {!isLoading && filteredDramas.length === 0 && isSearchMode && (
            <div className='flex justify-center py-16'>
              <div className='relative px-12 py-10 rounded-3xl bg-linear-to-br from-gray-50 via-slate-50 to-gray-100 dark:from-gray-800/40 dark:via-slate-800/40 dark:to-gray-800/50 border border-gray-200/50 dark:border-gray-700/50 shadow-xl backdrop-blur-sm overflow-hidden max-w-md'>
                {/* 装饰性元素 */}
                <div className='absolute top-0 left-0 w-32 h-32 bg-linear-to-br from-purple-200/20 to-pink-200/20 rounded-full blur-3xl'></div>
                <div className='absolute bottom-0 right-0 w-32 h-32 bg-linear-to-br from-blue-200/20 to-teal-200/20 rounded-full blur-3xl'></div>

                {/* 内容 */}
                <div className='relative flex flex-col items-center gap-4'>
                  {/* 搜索图标 */}
                  <div className='relative'>
                    <div className='w-24 h-24 rounded-full bg-linear-to-br from-gray-100 to-slate-200 dark:from-gray-700 dark:to-slate-700 flex items-center justify-center shadow-lg'>
                      <svg
                        className='w-12 h-12 text-gray-400 dark:text-gray-500'
                        fill='none'
                        stroke='currentColor'
                        viewBox='0 0 24 24'
                      >
                        <path
                          strokeLinecap='round'
                          strokeLinejoin='round'
                          strokeWidth='1.5'
                          d='M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'
                        ></path>
                      </svg>
                    </div>
                    {/* 浮动小点装饰 */}
                    <div className='absolute -top-1 -right-1 w-3 h-3 bg-purple-400 rounded-full animate-ping'></div>
                    <div className='absolute -bottom-1 -left-1 w-2 h-2 bg-pink-400 rounded-full animate-pulse'></div>
                  </div>

                  {/* 文字内容 */}
                  <div className='text-center space-y-2'>
                    <h3 className='text-xl font-bold text-gray-800 dark:text-gray-200'>
                      没有找到相关短剧
                    </h3>
                    <p className='text-sm text-gray-600 dark:text-gray-400 max-w-xs'>
                      {hasNextPage
                        ? '当前分类已加载的内容里没有匹配项，可以加载更多、换个关键词或切换分类'
                        : '换个关键词试试，或者切换其他分类'}
                    </p>
                  </div>

                  {/* 按钮 */}
                  <button
                    onClick={() => handleSearch('')}
                    className='mt-2 px-5 py-2 bg-gray-900 text-white dark:bg-white dark:text-gray-950 rounded-full text-sm font-medium hover:opacity-90 transition-opacity'
                  >
                    清除搜索条件
                  </button>

                  {/* 装饰线 */}
                  <div className='w-16 h-1 bg-linear-to-r from-transparent via-gray-300 to-transparent dark:via-gray-600 rounded-full'></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 返回顶部悬浮按钮 */}
      <button
        onClick={scrollToTop}
        className={`fixed bottom-20 md:bottom-6 right-6 z-500 w-10 h-10 bg-black/70 dark:bg-white/15 hover:bg-black/85 dark:hover:bg-white/25 text-white rounded-full backdrop-blur-md border border-white/15 transition-all duration-200 flex items-center justify-center ${
          showBackToTop
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-3 pointer-events-none'
        }`}
        aria-label='返回顶部'
      >
        <ChevronUp className='w-5 h-5' />
      </button>
    </PageLayout>
  );
}
