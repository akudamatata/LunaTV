/* eslint-disable no-console,react-hooks/exhaustive-deps,@typescript-eslint/no-explicit-any */

'use client';

import { ChevronUp } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, infiniteQueryOptions } from '@tanstack/react-query';

import { isAIRecommendFeatureDisabled } from '@/lib/ai-recommend.client';
import { GetBangumiCalendarData } from '@/lib/bangumi.client';
import {
  getDoubanCategories,
  getDoubanList,
  getDoubanRecommends,
} from '@/lib/douban.client';
import { DoubanItem, DoubanResult } from '@/lib/types';

import DoubanCardSkeleton from '@/components/DoubanCardSkeleton';
import DoubanCustomSelector from '@/components/DoubanCustomSelector';
import DoubanSelector from '@/components/DoubanSelector';
import PageLayout from '@/components/PageLayout';
import VideoCard from '@/components/VideoCard';
import VirtualGrid from '@/components/VirtualGrid';

const PAGE_SIZE = 25;

// Query Options 工厂函数
const doubanListOptions = (
  type: string,
  primarySelection: string,
  secondarySelection: string,
  multiLevelValues: Record<string, string>,
  selectedWeekday: string,
  customCategories: Array<{ name: string; type: 'movie' | 'tv'; query: string }>
) => infiniteQueryOptions({
  queryKey: ['douban', type, primarySelection, secondarySelection, multiLevelValues, selectedWeekday],
  queryFn: async ({ pageParam = 0 }) => {
    if (type === 'custom') {
      const selectedCategory = customCategories.find(
        (cat) => cat.type === primarySelection && cat.query === secondarySelection
      );
      if (selectedCategory) {
        return await getDoubanList({
          tag: selectedCategory.query,
          type: selectedCategory.type,
          pageLimit: PAGE_SIZE,
          pageStart: pageParam * PAGE_SIZE,
        });
      }
      return { code: 200, message: 'success', list: [] };
    } else if (type === 'anime' && primarySelection === '每日放送') {
      if (pageParam > 0) {
        return { code: 200, message: 'success', list: [] };
      }
      const calendarData = await GetBangumiCalendarData();
      // Guard against non-array response (API blocked or error in CN environment)
      if (!Array.isArray(calendarData)) {
        console.warn('[Bangumi] Calendar data is not an array, API may be blocked:', calendarData);
        return { code: 200, message: 'success', list: [] };
      }
      const weekdayData = calendarData.find((item) => item.weekday.en === selectedWeekday);
      if (weekdayData) {
        return {
          code: 200,
          message: 'success',
          list: weekdayData.items.map((item) => ({
            id: item.id?.toString() || '',
            title: item.name_cn || item.name,
            poster:
              item.images?.large ||
              item.images?.common ||
              item.images?.medium ||
              item.images?.small ||
              item.images?.grid ||
              '/placeholder-poster.jpg',
            rate: item.rating?.score?.toFixed(1) || '',
            year: item.air_date?.split('-')?.[0] || '',
          })),
        };
      }
      return { code: 200, message: 'success', list: [] };
    } else if (type === 'anime') {
      return await getDoubanRecommends({
        kind: primarySelection === '番剧' ? 'tv' : 'movie',
        pageLimit: PAGE_SIZE,
        pageStart: pageParam * PAGE_SIZE,
        category: '动画',
        format: primarySelection === '番剧' ? '电视剧' : '',
        region: multiLevelValues.region || '',
        year: multiLevelValues.year || '',
        platform: multiLevelValues.platform || '',
        sort: multiLevelValues.sort || '',
        label: multiLevelValues.label || '',
      });
    } else if (primarySelection === '全部') {
      return await getDoubanRecommends({
        kind: type === 'show' ? 'tv' : (type as 'tv' | 'movie'),
        pageLimit: PAGE_SIZE,
        pageStart: pageParam * PAGE_SIZE,
        category: multiLevelValues.type || '',
        format: type === 'show' ? '综艺' : type === 'tv' ? '电视剧' : '',
        region: multiLevelValues.region || '',
        year: multiLevelValues.year || '',
        platform: multiLevelValues.platform || '',
        sort: multiLevelValues.sort || '',
        label: multiLevelValues.label || '',
      });
    } else {
      const kind = type === 'tv' || type === 'show' ? 'tv' : (type as 'tv' | 'movie');
      const category = type === 'tv' || type === 'show' ? type : primarySelection;
      return await getDoubanCategories({
        kind,
        category,
        type: secondarySelection,
        pageLimit: PAGE_SIZE,
        pageStart: pageParam * PAGE_SIZE,
      });
    }
  },
  initialPageParam: 0,
  getNextPageParam: (lastPage, allPages) => {
    if (!lastPage?.list || lastPage.list.length < PAGE_SIZE) {
      return undefined;
    }
    return allPages.length;
  },
  enabled: !!type,
  staleTime: 2 * 60 * 1000,
  gcTime: 5 * 60 * 1000,
});

function DoubanPageClient() {
  const searchParams = useSearchParams();
  const [selectorsReady, setSelectorsReady] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadingRef = useRef<HTMLDivElement>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [useVirtualization, setUseVirtualization] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('useDoubanVirtualization');
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });

  const type = searchParams.get('type') || 'movie';

  const [customCategories, setCustomCategories] = useState<
    Array<{ name: string; type: 'movie' | 'tv'; query: string }>
  >([]);

  const [primarySelection, setPrimarySelection] = useState<string>(() => {
    if (type === 'movie') return '热门';
    if (type === 'tv' || type === 'show') return '最近热门';
    if (type === 'anime') return '每日放送';
    return '';
  });
  const [secondarySelection, setSecondarySelection] = useState<string>(() => {
    if (type === 'movie') return '全部';
    if (type === 'tv') return 'tv';
    if (type === 'show') return 'show';
    return '全部';
  });

  const [multiLevelValues, setMultiLevelValues] = useState<Record<string, string>>({
    type: 'all',
    region: 'all',
    year: 'all',
    platform: 'all',
    label: 'all',
    sort: 'T',
  });

  const [selectedWeekday, setSelectedWeekday] = useState<string>('');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiCheckComplete, setAiCheckComplete] = useState(false);

  // 使用 useInfiniteQuery
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery(
    doubanListOptions(type, primarySelection, secondarySelection, multiLevelValues, selectedWeekday, customCategories)
  );

  // 扁平化所有页面数据，过滤掉 null/undefined 项
  const allItems = useMemo(
    () => data?.pages.flatMap((page) => page.list).filter((item): item is DoubanItem => !!item?.id) ?? [],
    [data]
  );

  // 处理滚动到底部加载更多
  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // 保存虚拟化设置
  const toggleVirtualization = () => {
    const newValue = !useVirtualization;
    setUseVirtualization(newValue);
    if (typeof window !== 'undefined') {
      localStorage.setItem('useDoubanVirtualization', JSON.stringify(newValue));
    }
  };

  // 获取自定义分类数据
  useEffect(() => {
    const runtimeConfig = (window as any).RUNTIME_CONFIG;
    if (runtimeConfig?.CUSTOM_CATEGORIES?.length > 0) {
      setCustomCategories(runtimeConfig.CUSTOM_CATEGORIES);
    }
  }, []);

  // 页面级别的AI权限检测
  useEffect(() => {
    const disabled = isAIRecommendFeatureDisabled();
    setAiEnabled(!disabled);
    setAiCheckComplete(true);
  }, []);

  // 初始化时标记选择器为准备好状态
  useEffect(() => {
    const timer = setTimeout(() => {
      setSelectorsReady(true);
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  // 监听滚动位置，控制返回顶部按钮显示
  useEffect(() => {
    const getScrollTop = () => document.body.scrollTop || 0;

    let isRunning = false;
    const checkScrollPosition = () => {
      if (!isRunning) return;
      const scrollTop = getScrollTop();
      setShowBackToTop(scrollTop > 300);
      requestAnimationFrame(checkScrollPosition);
    };

    isRunning = true;
    checkScrollPosition();

    const handleScroll = () => {
      setShowBackToTop(getScrollTop() > 300);
    };

    document.body.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      isRunning = false;
      document.body.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // type变化时重置selectorsReady
  useEffect(() => {
    setSelectorsReady(false);
  }, [type]);

  // 当type变化时重置选择器状态
  useEffect(() => {
    if (type === 'custom' && customCategories.length > 0) {
      const types = Array.from(new Set(customCategories.map((cat) => cat.type)));
      if (types.length > 0) {
        let selectedType = types.includes('movie') ? 'movie' : types[0];
        setPrimarySelection(selectedType);
        const firstCategory = customCategories.find((cat) => cat.type === selectedType);
        if (firstCategory) {
          setSecondarySelection(firstCategory.query);
        }
      }
    } else {
      if (type === 'movie') {
        setPrimarySelection('热门');
        setSecondarySelection('全部');
      } else if (type === 'tv') {
        setPrimarySelection('最近热门');
        setSecondarySelection('tv');
      } else if (type === 'show') {
        setPrimarySelection('最近热门');
        setSecondarySelection('show');
      } else if (type === 'anime') {
        setPrimarySelection('每日放送');
        setSecondarySelection('全部');
      } else {
        setPrimarySelection('');
        setSecondarySelection('全部');
      }
    }

    setMultiLevelValues({
      type: 'all',
      region: 'all',
      year: 'all',
      platform: 'all',
      label: 'all',
      sort: 'T',
    });

    const timer = setTimeout(() => {
      setSelectorsReady(true);
    }, 50);

    return () => clearTimeout(timer);
  }, [type, customCategories]);

  const skeletonData = Array.from({ length: 25 }, (_, index) => index);

  // 处理选择器变化
  const handlePrimaryChange = useCallback(
    (value: string) => {
      if (value !== primarySelection) {
        setMultiLevelValues({
          type: 'all',
          region: 'all',
          year: 'all',
          platform: 'all',
          label: 'all',
          sort: 'T',
        });

        if (type === 'custom' && customCategories.length > 0) {
          const firstCategory = customCategories.find((cat) => cat.type === value);
          if (firstCategory) {
            setPrimarySelection(value);
            setSecondarySelection(firstCategory.query);
          } else {
            setPrimarySelection(value);
          }
        } else {
          if ((type === 'tv' || type === 'show') && value === '最近热门') {
            setPrimarySelection(value);
            if (type === 'tv') {
              setSecondarySelection('tv');
            } else if (type === 'show') {
              setSecondarySelection('show');
            }
          } else {
            setPrimarySelection(value);
          }
        }
      }
    },
    [primarySelection, type, customCategories]
  );

  const handleSecondaryChange = useCallback(
    (value: string) => {
      if (value !== secondarySelection) {
        setSecondarySelection(value);
      }
    },
    [secondarySelection]
  );

  const handleMultiLevelChange = useCallback(
    (values: Record<string, string>) => {
      const isEqual = (obj1: Record<string, string>, obj2: Record<string, string>) => {
        const keys1 = Object.keys(obj1).sort();
        const keys2 = Object.keys(obj2).sort();
        if (keys1.length !== keys2.length) return false;
        return keys1.every((key) => obj1[key] === obj2[key]);
      };

      if (!isEqual(values, multiLevelValues)) {
        setMultiLevelValues(values);
      }
    },
    [multiLevelValues]
  );

  const handleWeekdayChange = useCallback((weekday: string) => {
    setSelectedWeekday(weekday);
  }, []);

  const getPageTitle = () => {
    return type === 'movie'
      ? '电影'
      : type === 'tv'
        ? '电视剧'
        : type === 'anime'
          ? '动漫'
          : type === 'show'
            ? '综艺'
            : '自定义';
  };

  const getPageDescription = () => {
    if (type === 'anime' && primarySelection === '每日放送') {
      return '来自 Bangumi 番组计划的精选内容';
    }
    return '来自豆瓣的精选内容';
  };

  const getActivePath = () => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);

    const queryString = params.toString();
    const activePath = `/douban${queryString ? `?${queryString}` : ''}`;
    return activePath;
  };

  const scrollToTop = () => {
    try {
      document.body.scrollTo({
        top: 0,
        behavior: 'smooth',
      });
    } catch (error) {
      document.body.scrollTop = 0;
    }
  };

  return (
    <PageLayout activePath={getActivePath()}>
      <div className='overflow-visible pt-6 sm:pt-8 md:pt-10 pb-40 md:pb-safe-bottom'>
        {/* 页面标题和选择器 */}
        <div className='mb-6 sm:mb-8 space-y-4 sm:space-y-6'>
          {/* 页面标题 */}
          <div>
            <h1 className='text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white'>
              {getPageTitle()}
            </h1>
            <p className='mt-1.5 text-sm text-gray-500 dark:text-white/50'>
              {getPageDescription()}
            </p>
          </div>

          {/* 选择器组件 */}
          {type !== 'custom' ? (
            <div className='rounded-2xl p-4 sm:p-5 bg-white/80 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] backdrop-blur-xl'>
              <DoubanSelector
                type={type as 'movie' | 'tv' | 'show' | 'anime'}
                primarySelection={primarySelection}
                secondarySelection={secondarySelection}
                onPrimaryChange={handlePrimaryChange}
                onSecondaryChange={handleSecondaryChange}
                onMultiLevelChange={handleMultiLevelChange}
                onWeekdayChange={handleWeekdayChange}
              />
            </div>
          ) : (
            <div className='rounded-2xl p-4 sm:p-5 bg-white/80 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] backdrop-blur-xl'>
              <DoubanCustomSelector
                customCategories={customCategories}
                primarySelection={primarySelection}
                secondarySelection={secondarySelection}
                onPrimaryChange={handlePrimaryChange}
                onSecondaryChange={handleSecondaryChange}
              />
            </div>
          )}

          {/* 虚拟化开关 */}
          <div className='flex items-center justify-end gap-3 px-1'>
            <label className='flex items-center gap-2.5 cursor-pointer select-none group'>
              <span className='text-xs font-medium text-gray-500 dark:text-white/50 group-hover:text-gray-900 dark:group-hover:text-white/85 transition-colors'>
                虚拟滑动
              </span>
              <button
                type='button'
                role='switch'
                aria-checked={useVirtualization}
                onClick={toggleVirtualization}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none ${
                  useVirtualization ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                    useVirtualization ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </label>
          </div>
        </div>

        {/* 内容展示区域 */}
        <div className='max-w-[95%] mx-auto mt-8 overflow-visible'>
          {/* 条件渲染：虚拟化 vs 传统网格 */}
          {useVirtualization ? (
            <>
              {isLoading || !selectorsReady
                ? <div className='justify-start grid grid-cols-3 gap-x-2 gap-y-12 px-0 sm:px-2 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] sm:gap-x-8 sm:gap-y-20'>
                  {skeletonData.map((index) => <DoubanCardSkeleton key={index} />)}
                </div>
                : <VirtualGrid
                  items={allItems}
                  className='grid-cols-3 gap-x-2 px-0 sm:px-2 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] sm:gap-x-8'
                  rowGapClass='pb-12 sm:pb-20'
                  estimateRowHeight={320}
                  endReached={handleEndReached}
                  endReachedThreshold={3}
                  restoreKey={`douban:${type}:${primarySelection}:${secondarySelection}:${selectedWeekday}:${JSON.stringify(multiLevelValues)}`}
                  renderItem={(item, index) => {
                    const mappedType = type === 'movie' ? 'movie' : type === 'show' ? 'variety' : type === 'tv' ? 'tv' : type === 'anime' ? 'anime' : '';
                    return (
                      <div key={`${item.title}-${index}`} className='w-full'>
                        <VideoCard
                          from='douban'
                          source='douban'
                          id={item.id}
                          source_name='豆瓣'
                          title={item.title}
                          poster={item.poster}
                          douban_id={Number(item.id)}
                          rate={item.rate}
                          year={item.year}
                          type={mappedType}
                          isBangumi={type === 'anime' && primarySelection === '每日放送'}
                          aiEnabled={aiEnabled}
                          aiCheckComplete={aiCheckComplete}
                          priority={index < 30}
                        />
                      </div>
                    );
                  }}
                />
              }

              {/* 加载更多指示器 */}
              {hasNextPage && !isLoading && (
                <div
                  ref={(el) => {
                    if (el && el.offsetParent !== null) {
                      (loadingRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
                    }
                  }}
                  className='flex justify-center mt-10 py-6'
                >
                  {isFetchingNextPage && (
                    <div className='inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08]'>
                      <div className='animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-gray-900 dark:border-white/20 dark:border-t-white' />
                      <span className='text-xs text-gray-600 dark:text-white/70'>加载中...</span>
                    </div>
                  )}
                </div>
              )}

              {/* 没有更多数据提示 */}
              {!hasNextPage && allItems.length > 0 && (
                <div className='flex justify-center mt-10 py-6'>
                  <p className='text-xs text-gray-400 dark:text-white/40 tabular-nums'>
                    已加载全部 {allItems.length} 项内容
                  </p>
                </div>
              )}

              {/* 空状态 */}
              {!isLoading && selectorsReady && allItems.length === 0 && (
                <div className='flex justify-center py-16'>
                  <div className='px-8 py-10 rounded-2xl bg-white/70 dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] max-w-md text-center space-y-2'>
                    <h3 className='text-base font-semibold text-gray-900 dark:text-white'>暂无相关内容</h3>
                    <p className='text-xs sm:text-sm text-gray-500 dark:text-white/45'>
                      尝试调整筛选条件或切换其他分类查看更多内容
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* 传统网格渲染 */}
              <div className='justify-start grid grid-cols-3 gap-x-2 gap-y-12 px-0 sm:px-2 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] sm:gap-x-8 sm:gap-y-20'>
                {isLoading || !selectorsReady
                  ? skeletonData.map((index) => <DoubanCardSkeleton key={index} />)
                  : allItems.map((item, index) => {
                    const mappedType = type === 'movie' ? 'movie' : type === 'show' ? 'variety' : type === 'tv' ? 'tv' : type === 'anime' ? 'anime' : '';
                    return (
                      <div key={`${item.title}-${index}`} className='w-full'>
                        <VideoCard
                          from='douban'
                          source='douban'
                          id={item.id}
                          source_name='豆瓣'
                          title={item.title}
                          poster={item.poster}
                          douban_id={Number(item.id)}
                          rate={item.rate}
                          year={item.year}
                          type={mappedType}
                          isBangumi={type === 'anime' && primarySelection === '每日放送'}
                          aiEnabled={aiEnabled}
                          aiCheckComplete={aiCheckComplete}
                        />
                      </div>
                    );
                  })}
              </div>

              {/* 加载更多指示器 */}
              {hasNextPage && !isLoading && (
                <div
                  ref={(el) => {
                    if (el && el.offsetParent !== null) {
                      (loadingRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
                    }
                  }}
                  className='flex justify-center mt-10 py-6'
                >
                  {isFetchingNextPage && (
                    <div className='inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08]'>
                      <div className='animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-gray-900 dark:border-white/20 dark:border-t-white' />
                      <span className='text-xs text-gray-600 dark:text-white/70'>加载中...</span>
                    </div>
                  )}
                </div>
              )}

              {/* 没有更多数据提示 */}
              {!hasNextPage && allItems.length > 0 && (
                <div className='flex justify-center mt-10 py-6'>
                  <p className='text-xs text-gray-400 dark:text-white/40 tabular-nums'>
                    已加载全部 {allItems.length} 项内容
                  </p>
                </div>
              )}

              {/* 空状态 */}
              {!isLoading && allItems.length === 0 && (
                <div className='flex justify-center py-16'>
                  <div className='px-8 py-10 rounded-2xl bg-white/70 dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] max-w-md text-center space-y-2'>
                    <h3 className='text-base font-semibold text-gray-900 dark:text-white'>
                      暂无相关内容
                    </h3>
                    <p className='text-xs sm:text-sm text-gray-500 dark:text-white/45'>
                      尝试调整筛选条件或切换其他分类查看更多内容
                    </p>
                  </div>
                </div>
              )}
            </>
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

export default function DoubanPage() {
  return (
    <Suspense>
      <DoubanPageClient />
    </Suspense>
  );
}
