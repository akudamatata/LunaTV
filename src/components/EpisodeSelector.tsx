/* eslint-disable @next/next/no-img-element */

import { useRouter } from 'next/navigation';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Gauge, RefreshCw, Wifi } from 'lucide-react';

import { SearchResult } from '@/lib/types';
import { getVideoResolutionFromM3u8, processImageUrl, VideoSourceTestResult } from '@/lib/utils';

// 使用统一的视频测试结果类型
type VideoInfo = VideoSourceTestResult;

// 延迟容差：延迟差距小于此值时，优先比较速度（避免因微小延迟差异导致排序抖动）
const RESPONSE_TIE_BREAKER_MS = 300;

interface EpisodeSelectorProps {
  /** 总集数 */
  totalEpisodes: number;
  /** 剧集标题 */
  episodes_titles: string[];
  /** 每页显示多少集，默认 50 */
  episodesPerPage?: number;
  /** 当前选中的集数（1 开始） */
  value?: number;
  /** 用户点击选集后的回调 */
  onChange?: (episodeNumber: number) => void;
  /** 换源相关 */
  onSourceChange?: (source: string, id: string, title: string) => void;
  currentSource?: string;
  currentId?: string;
  videoTitle?: string;
  videoYear?: string;
  availableSources?: SearchResult[];
  sourceSearchLoading?: boolean;
  sourceSearchError?: string | null;
  /** 预计算的测速结果，避免重复测速 */
  precomputedVideoInfo?: Map<string, VideoInfo>;
}

/**
 * 选集组件，支持分页、自动滚动聚焦当前分页标签，以及换源功能。
 */
const EpisodeSelector: React.FC<EpisodeSelectorProps> = ({
  totalEpisodes,
  episodes_titles,
  episodesPerPage = 50,
  value = 1,
  onChange,
  onSourceChange,
  currentSource,
  currentId,
  videoTitle,
  availableSources = [],
  sourceSearchLoading = false,
  sourceSearchError = null,
  precomputedVideoInfo,
}) => {
  const router = useRouter();
  const pageCount = Math.ceil(totalEpisodes / episodesPerPage);

  // 存储每个源的视频信息
  const [videoInfoMap, setVideoInfoMap] = useState<Map<string, VideoInfo>>(
    new Map()
  );
  const [attemptedSources, setAttemptedSources] = useState<Set<string>>(
    new Set()
  );

  // 手动测速相关状态
  const [manualTesting, setManualTesting] = useState(false);
  const [manualProgress, setManualProgress] = useState({ done: 0, total: 0 });
  const [testingSourceKeys, setTestingSourceKeys] = useState<Set<string>>(new Set());

  // 排序模式状态：'original' | 'speed' | 'name'
  const [sortMode, setSortMode] = useState<'original' | 'speed' | 'name'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('episodeSelectorSortMode');
      if (saved === 'speed' || saved === 'name' || saved === 'original') {
        return saved;
      }
    }
    return 'original';
  });

  // 使用 ref 来避免闭包问题
  const attemptedSourcesRef = useRef<Set<string>>(new Set());
  const videoInfoMapRef = useRef<Map<string, VideoInfo>>(new Map());

  // 同步状态到 ref
  useEffect(() => {
    attemptedSourcesRef.current = attemptedSources;
  }, [attemptedSources]);

  useEffect(() => {
    videoInfoMapRef.current = videoInfoMap;
  }, [videoInfoMap]);

  // 主要的 tab 状态：'episodes' 或 'sources'
  // 当只有一集时默认展示 "换源"，并隐藏 "选集" 标签
  const [activeTab, setActiveTab] = useState<'episodes' | 'sources'>(
    totalEpisodes > 1 ? 'episodes' : 'sources'
  );

  // 当前分页索引（0 开始）
  const initialPage = Math.floor((value - 1) / episodesPerPage);
  const [currentPage, setCurrentPage] = useState<number>(initialPage);

  // 是否倒序显示
  const [descending, setDescending] = useState<boolean>(false);

  // 根据 descending 状态计算实际显示的分页索引
  const displayPage = useMemo(() => {
    if (descending) {
      return pageCount - 1 - currentPage;
    }
    return currentPage;
  }, [currentPage, descending, pageCount]);

  // 获取视频信息的函数 - 移除 attemptedSources 依赖避免不必要的重新创建
  const getVideoInfo = useCallback(async (source: SearchResult) => {
    const sourceKey = `${source.source}-${source.id}`;

    // 使用 ref 获取最新的状态，避免闭包问题
    if (attemptedSourcesRef.current.has(sourceKey)) {
      return;
    }

    // 获取第一集的URL
    if (!source.episodes || source.episodes.length === 0) {
      return;
    }
    const episodeUrl =
      source.episodes.length > 1 ? source.episodes[1] : source.episodes[0];

    // 标记为已尝试
    setAttemptedSources((prev) => new Set(prev).add(sourceKey));

    try {
      const info = await getVideoResolutionFromM3u8(episodeUrl);
      setVideoInfoMap((prev) => new Map(prev).set(sourceKey, info));
    } catch (error) {
      // 失败时保存错误状态
      setVideoInfoMap((prev) =>
        new Map(prev).set(sourceKey, {
          quality: '错误',
          loadSpeed: '未知',
          pingTime: 0,
          hasError: true,
          status: 'failed',
          message: error instanceof Error ? error.message : '测速失败',
          playable: false,
          testedAt: Date.now(),
        })
      );
    }
  }, []);

  // 当有预计算结果时，先合并到videoInfoMap中
  useEffect(() => {
    if (precomputedVideoInfo && precomputedVideoInfo.size > 0) {
      // 原子性地更新两个状态，避免时序问题
      setVideoInfoMap((prev) => {
        const newMap = new Map(prev);
        precomputedVideoInfo.forEach((value, key) => {
          newMap.set(key, value);
        });
        return newMap;
      });

      setAttemptedSources((prev) => {
        const newSet = new Set(prev);
        precomputedVideoInfo.forEach((info, key) => {
          if (!info.hasError) {
            newSet.add(key);
          }
        });
        return newSet;
      });

      // 同步更新 ref，确保 getVideoInfo 能立即看到更新
      precomputedVideoInfo.forEach((info, key) => {
        if (!info.hasError) {
          attemptedSourcesRef.current.add(key);
        }
      });
    }
  }, [precomputedVideoInfo]);

  // 读取本地"优选和测速"开关，默认开启
  const [optimizationEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('enableOptimization');
      if (saved !== null) {
        try {
          return JSON.parse(saved);
        } catch {
          /* ignore */
        }
      }
    }
    return false;
  });

  // 手动测速函数
  const handleManualSpeedTest = useCallback(async () => {
    if (manualTesting || availableSources.length === 0) return;

    setManualTesting(true);
    setManualProgress({ done: 0, total: availableSources.length });

    // 清空之前的测速结果
    setVideoInfoMap(new Map());
    setAttemptedSources(new Set());
    attemptedSourcesRef.current = new Set();
    videoInfoMapRef.current = new Map();

    const batchSize = 3; // 每批测试3个源
    let completed = 0;

    for (let i = 0; i < availableSources.length; i += batchSize) {
      const batch = availableSources.slice(i, i + batchSize);

      // 标记正在测试的源
      batch.forEach(source => {
        const sourceKey = `${source.source}-${source.id}`;
        setTestingSourceKeys(prev => new Set(prev).add(sourceKey));
      });

      await Promise.all(
        batch.map(async (source) => {
          const sourceKey = `${source.source}-${source.id}`;

          if (!source.episodes || source.episodes.length === 0) {
            completed++;
            setManualProgress({ done: completed, total: availableSources.length });
            setTestingSourceKeys(prev => {
              const next = new Set(prev);
              next.delete(sourceKey);
              return next;
            });
            return;
          }

          const episodeUrl = source.episodes.length > 1 ? source.episodes[1] : source.episodes[0];

          try {
            const info = await getVideoResolutionFromM3u8(episodeUrl);
            setVideoInfoMap(prev => new Map(prev).set(sourceKey, info));
            setAttemptedSources(prev => new Set(prev).add(sourceKey));
            attemptedSourcesRef.current.add(sourceKey);
          } catch (error) {
            setVideoInfoMap(prev =>
              new Map(prev).set(sourceKey, {
                quality: '错误',
                loadSpeed: '未知',
                pingTime: 9999,
                hasError: true,
                status: 'failed',
                message: error instanceof Error ? error.message : '测速失败',
                playable: false,
                testedAt: Date.now(),
              })
            );
            setAttemptedSources(prev => new Set(prev).add(sourceKey));
            attemptedSourcesRef.current.add(sourceKey);
          } finally {
            completed++;
            setManualProgress({ done: completed, total: availableSources.length });
            setTestingSourceKeys(prev => {
              const next = new Set(prev);
              next.delete(sourceKey);
              return next;
            });
          }
        })
      );
    }

    setManualTesting(false);
    setTestingSourceKeys(new Set());

    // 测速完成后自动切换到速度排序
    setSortMode('speed');
    localStorage.setItem('episodeSelectorSortMode', 'speed');
  }, [manualTesting, availableSources]);

  // 当切换到换源tab并且有源数据时，异步获取视频信息 - 移除 attemptedSources 依赖避免循环触发
  useEffect(() => {
    const fetchVideoInfosInBatches = async () => {
      if (
        !optimizationEnabled || // 若关闭测速则直接退出
        activeTab !== 'sources' ||
        availableSources.length === 0
      )
        return;

      // 筛选出尚未测速的播放源
      const pendingSources = availableSources.filter((source) => {
        const sourceKey = `${source.source}-${source.id}`;
        return !attemptedSourcesRef.current.has(sourceKey);
      });

      if (pendingSources.length === 0) return;

      const batchSize = Math.ceil(pendingSources.length / 2);

      for (let start = 0; start < pendingSources.length; start += batchSize) {
        const batch = pendingSources.slice(start, start + batchSize);
        await Promise.all(batch.map(getVideoInfo));
      }
    };

    fetchVideoInfosInBatches();
    // 依赖项保持与之前一致
  }, [activeTab, availableSources, getVideoInfo, optimizationEnabled]);

  // 升序分页标签
  const categoriesAsc = useMemo(() => {
    return Array.from({ length: pageCount }, (_, i) => {
      const start = i * episodesPerPage + 1;
      const end = Math.min(start + episodesPerPage - 1, totalEpisodes);
      return { start, end };
    });
  }, [pageCount, episodesPerPage, totalEpisodes]);

  // 根据 descending 状态决定分页标签的排序和内容
  const categories = useMemo(() => {
    if (descending) {
      // 倒序时，label 也倒序显示
      return [...categoriesAsc]
        .reverse()
        .map(({ start, end }) => `${end}-${start}`);
    }
    return categoriesAsc.map(({ start, end }) => `${start}-${end}`);
  }, [categoriesAsc, descending]);

  const categoryContainerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // 添加鼠标悬停状态管理
  const [isCategoryHovered, setIsCategoryHovered] = useState(false);

  // 阻止页面竖向滚动
  const preventPageScroll = useCallback((e: WheelEvent) => {
    if (isCategoryHovered) {
      e.preventDefault();
    }
  }, [isCategoryHovered]);

  // 处理滚轮事件，实现横向滚动
  const handleWheel = useCallback((e: WheelEvent) => {
    if (isCategoryHovered && categoryContainerRef.current) {
      e.preventDefault(); // 阻止默认的竖向滚动

      const container = categoryContainerRef.current;
      const scrollAmount = e.deltaY * 2; // 调整滚动速度

      // 根据滚轮方向进行横向滚动
      container.scrollBy({
        left: scrollAmount,
        behavior: 'smooth'
      });
    }
  }, [isCategoryHovered]);

  // 添加全局wheel事件监听器
  useEffect(() => {
    if (isCategoryHovered) {
      // 鼠标悬停时阻止页面滚动
      document.addEventListener('wheel', preventPageScroll, { passive: false });
      document.addEventListener('wheel', handleWheel, { passive: false });
    } else {
      // 鼠标离开时恢复页面滚动
      document.removeEventListener('wheel', preventPageScroll);
      document.removeEventListener('wheel', handleWheel);
    }

    return () => {
      document.removeEventListener('wheel', preventPageScroll);
      document.removeEventListener('wheel', handleWheel);
    };
  }, [isCategoryHovered, preventPageScroll, handleWheel]);

  // 当分页切换时，将激活的分页标签滚动到视口中间
  useEffect(() => {
    const btn = buttonRefs.current[displayPage];
    if (btn) {
      // 使用原生 scrollIntoView API 自动滚动到视口中央
      btn.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',  // 水平居中显示选中的分页
      });
    }
  }, [displayPage, pageCount]);

  // 处理换源tab点击，只在点击时才搜索
  const handleSourceTabClick = () => {
    setActiveTab('sources');
  };

  const handleCategoryClick = useCallback(
    (index: number) => {
      if (descending) {
        // 在倒序时，需要将显示索引转换为实际索引
        setCurrentPage(pageCount - 1 - index);
      } else {
        setCurrentPage(index);
      }
    },
    [descending, pageCount]
  );

  const handleEpisodeClick = useCallback(
    (episodeNumber: number) => {
      onChange?.(episodeNumber);
    },
    [onChange]
  );

  const handleSourceClick = useCallback(
    (source: SearchResult) => {
      onSourceChange?.(source.source, source.id, source.title);
    },
    [onSourceChange]
  );

  const currentStart = currentPage * episodesPerPage + 1;
  const currentEnd = Math.min(
    currentStart + episodesPerPage - 1,
    totalEpisodes
  );

  return (
    <div className='p-3.5 sm:p-4 h-auto max-h-[240px] lg:h-full lg:max-h-none bg-white/72 dark:bg-[#0e1015]/80 backdrop-blur-2xl dark:backdrop-blur-xl flex flex-col border-t lg:border-t-0 lg:border-l border-black/[0.06] dark:border-white/[0.08] overflow-hidden'>
      {/* 顶部 Apple Segmented Control（多集显示「选集 | 换源」，单集/电影改为紧凑左对齐标题避免笨重全宽灰条） */}
      {totalEpisodes > 1 ? (
        <div className='flex items-center p-1 mb-3 rounded-full bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08] shrink-0'>
          <button
            type='button'
            onClick={() => setActiveTab('episodes')}
            className={`flex-1 py-1.5 px-3 text-center text-xs sm:text-sm font-medium rounded-full transition-colors duration-200 ${
              activeTab === 'episodes'
                ? 'bg-white dark:bg-white/15 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-white/50 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            选集
          </button>
          <button
            type='button'
            onClick={handleSourceTabClick}
            className={`flex-1 py-1.5 px-3 text-center text-xs sm:text-sm font-medium rounded-full transition-colors duration-200 ${
              activeTab === 'sources'
                ? 'bg-white dark:bg-white/15 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-white/50 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            换源
          </button>
        </div>
      ) : (
        <div className='flex items-center justify-between mb-2.5 shrink-0'>
          <span className='text-xs font-semibold tracking-wide text-gray-600 dark:text-white/65'>
            播放源列表
          </span>
        </div>
      )}

      {/* 选集 Tab 内容 */}
      {activeTab === 'episodes' && (
        <>
          {/* 分页标签与正/倒序 */}
          <div className='flex items-center gap-2 mb-3 pb-2.5 border-b border-black/[0.06] dark:border-white/[0.06] shrink-0'>
            <div
              className='flex-1 overflow-x-auto scrollbar-hide'
              ref={categoryContainerRef}
              onMouseEnter={() => setIsCategoryHovered(true)}
              onMouseLeave={() => setIsCategoryHovered(false)}
              style={{
                WebkitOverflowScrolling: 'touch',
                scrollbarWidth: 'none',
                msOverflowStyle: 'none'
              }}
            >
              <div className='flex gap-1.5 min-w-max'>
                {categories.map((label, idx) => {
                  const isActive = idx === displayPage;
                  return (
                    <button
                      key={label}
                      ref={(el) => {
                        buttonRefs.current[idx] = el;
                      }}
                      onClick={() => handleCategoryClick(idx)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        isActive
                          ? 'bg-black/[0.08] dark:bg-white/[0.12] text-gray-900 dark:text-white'
                          : 'text-gray-500 dark:text-white/45 hover:text-gray-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              className='shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-gray-500 dark:text-white/50 hover:text-gray-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors'
              onClick={() => setDescending((prev) => !prev)}
              title={descending ? '切换为正序' : '切换为倒序'}
            >
              <svg className='w-3.5 h-3.5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4' />
              </svg>
            </button>
          </div>

          {/* 集数网格（短集数用 5 列等宽 Grid 左右齐平，长标题自动 2 列） */}
          {(() => {
            const len = currentEnd - currentStart + 1;
            const episodes = Array.from({ length: len }, (_, i) =>
              descending ? currentEnd - i : currentStart + i
            );
            const labels = episodes.map((episodeNumber) => {
              const title = episodes_titles?.[episodeNumber - 1];
              if (!title) return String(episodeNumber);
              const match = title.match(/(?:第)?(\d+)(?:集|话)/);
              return match ? match[1] : title;
            });
            const hasLongLabel = labels.some((l) => l.length > 4);
            return (
              <div
                className={`grid gap-2 overflow-y-auto flex-1 content-start pb-4 ${
                  hasLongLabel ? 'grid-cols-2' : 'grid-cols-5'
                }`}
              >
                {episodes.map((episodeNumber, idx) => {
                  const isActive = episodeNumber === value;
                  const label = labels[idx];
                  return (
                    <button
                      key={episodeNumber}
                      onClick={() => handleEpisodeClick(episodeNumber - 1)}
                      title={episodes_titles?.[episodeNumber - 1] || `第 ${episodeNumber} 集`}
                      className={`w-full min-h-[38px] px-2 py-1.5 flex items-center justify-center text-xs sm:text-sm font-medium rounded-xl transition-colors tabular-nums active:scale-95 ${
                        hasLongLabel ? 'truncate' : 'whitespace-nowrap'
                      } ${
                        isActive
                          ? 'bg-sky-400 text-gray-950 font-semibold'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-gray-700 dark:text-white/75 hover:bg-black/[0.09] dark:hover:bg-white/[0.12] hover:text-gray-900 dark:hover:text-white'
                      }`}
                    >
                      <span className='truncate'>{label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </>
      )}

      {activeTab === 'sources' && (
        <div className='flex flex-col h-full min-h-0'>
          {/* 精简一行测速与排序工具栏（Selene 风格） */}
          <div className='mb-3 space-y-2 shrink-0'>
            <div className='flex items-center justify-between gap-2'>
              <div className='inline-flex items-center p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.07]'>
                {[
                  { id: 'original' as const, label: '原始' },
                  { id: 'speed' as const, label: '速度' },
                  { id: 'name' as const, label: '名称' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type='button'
                    onClick={() => {
                      setSortMode(m.id);
                      localStorage.setItem('episodeSelectorSortMode', m.id);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors ${
                      sortMode === m.id
                        ? 'bg-white dark:bg-white/15 text-gray-900 dark:text-white shadow-sm'
                        : 'text-gray-500 dark:text-white/50 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                onClick={handleManualSpeedTest}
                disabled={manualTesting || availableSources.length === 0}
                className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] disabled:opacity-40 text-gray-700 dark:text-white/85 text-xs font-medium transition-colors active:scale-95 disabled:cursor-not-allowed'
              >
                <RefreshCw className={`w-3 h-3 ${manualTesting ? 'animate-spin text-sky-400' : ''}`} />
                <span>{manualTesting ? `${manualProgress.done}/${manualProgress.total}` : '测速'}</span>
              </button>
            </div>

            {manualTesting && (
              <div className='w-full h-1 bg-black/[0.06] dark:bg-white/[0.08] rounded-full overflow-hidden'>
                <div
                  className='h-full bg-sky-400 transition-all duration-300'
                  style={{ width: `${(manualProgress.done / Math.max(1, manualProgress.total)) * 100}%` }}
                />
              </div>
            )}
          </div>

          {sourceSearchLoading && (
            <div className='flex items-center justify-center py-8 gap-2'>
              <div className='animate-spin rounded-full h-4 w-4 border-2 border-white/20 border-t-sky-400'></div>
              <span className='text-xs text-gray-500 dark:text-white/50'>
                搜索片源中...
              </span>
            </div>
          )}

          {sourceSearchError && (
            <div className='flex items-center justify-center py-8'>
              <p className='text-xs text-rose-500 dark:text-rose-400'>
                {sourceSearchError}
              </p>
            </div>
          )}

          {!sourceSearchLoading &&
            !sourceSearchError &&
            availableSources.length === 0 && (
              <div className='flex items-center justify-center py-8'>
                <p className='text-xs text-gray-400 dark:text-white/40'>
                  暂无可用的换源
                </p>
              </div>
            )}

          {!sourceSearchLoading &&
            !sourceSearchError &&
            availableSources.length > 0 && (
              <div className='flex-1 overflow-y-auto space-y-2 sm:space-y-3 pb-20'>
                {availableSources
                  .sort((a, b) => {
                    const aIsCurrent =
                      a.source?.toString() === currentSource?.toString() &&
                      a.id?.toString() === currentId?.toString();
                    const bIsCurrent =
                      b.source?.toString() === currentSource?.toString() &&
                      b.id?.toString() === currentId?.toString();

                    // 当前源始终排在最前面
                    if (aIsCurrent && !bIsCurrent) return -1;
                    if (!aIsCurrent && bIsCurrent) return 1;

                    // 根据排序模式排序
                    if (sortMode === 'speed') {
                      const aKey = `${a.source}-${a.id}`;
                      const bKey = `${b.source}-${b.id}`;
                      const aInfo = videoInfoMap.get(aKey);
                      const bInfo = videoInfoMap.get(bKey);

                      // 有测速结果的排在前面
                      if (aInfo && !bInfo) return -1;
                      if (!aInfo && bInfo) return 1;

                      // 都有测速结果，按延迟排序（低到高）
                      if (aInfo && bInfo) {
                        // 可播放的排在不可播放的前面
                        const aPlayable = aInfo.playable !== false;
                        const bPlayable = bInfo.playable !== false;
                        if (aPlayable && !bPlayable) return -1;
                        if (!aPlayable && bPlayable) return 1;

                        // 都可播放，智能排序：延迟 + 速度
                        if (aPlayable && bPlayable) {
                          const pingDiff = (aInfo.pingTime || 0) - (bInfo.pingTime || 0);

                          // 延迟差距大于 300ms 时，按延迟排序
                          if (Math.abs(pingDiff) > RESPONSE_TIE_BREAKER_MS) {
                            return pingDiff;
                          }

                          // 延迟差距小，比速度（速度高的优先）
                          const speedDiff = (bInfo.speedKBps || 0) - (aInfo.speedKBps || 0);
                          if (speedDiff !== 0) return speedDiff;

                          // 速度也一样，再精确比延迟
                          if (pingDiff !== 0) return pingDiff;
                        }
                      }
                    } else if (sortMode === 'name') {
                      // 按名称排序
                      return (a.title || '').localeCompare(b.title || '', 'zh-CN');
                    }

                    // 默认保持原始顺序
                    return 0;
                  })
                  .map((source, index) => {
                    const isCurrentSource =
                      source.source?.toString() === currentSource?.toString() &&
                      source.id?.toString() === currentId?.toString();
                    return (
                      <div
                        key={`${source.source}-${source.id}`}
                        onClick={() => !isCurrentSource && handleSourceClick(source)}
                        className={`group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl transition-colors select-none duration-150 ${
                          isCurrentSource
                            ? 'bg-sky-500/[0.1] border border-sky-500/40'
                            : 'bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer border border-black/[0.05] dark:border-white/[0.06]'
                        }`}
                      >
                        {/* 左侧：干净片源名称为主标题（去掉重复海报与重复剧名） */}
                        <div className='min-w-0 flex-1'>
                          <div className='flex items-center gap-2 min-w-0'>
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isCurrentSource ? 'bg-sky-400' : 'bg-gray-300 dark:bg-white/25'}`} />
                            <span className='text-sm font-medium text-gray-900 dark:text-white/90 truncate'>
                              {String(source.source_name || source.source).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?\s*/gu, '')}
                            </span>
                            {isCurrentSource && (
                              <span className='px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-sky-500/15 text-sky-700 dark:text-sky-400 shrink-0'>
                                当前
                              </span>
                            )}
                          </div>
                          <div className='mt-0.5 pl-3.5 flex items-center gap-2 text-[11px] text-gray-500 dark:text-white/45 tabular-nums'>
                            {source.episodes.length > 1 && <span>{source.episodes.length} 集</span>}
                            {(() => {
                              const sourceKey = `${source.source}-${source.id}`;
                              const videoInfo = videoInfoMap.get(sourceKey);
                              const isTesting = testingSourceKeys.has(sourceKey);
                              if (isTesting) return <span className='text-sky-400'>测速中...</span>;
                              if (videoInfo?.hasError || videoInfo?.status === 'failed') {
                                return (
                                  <span
                                    className='text-rose-400 truncate max-w-[160px]'
                                    title={videoInfo.message || '测速失败'}
                                  >
                                    {videoInfo.message || '测速失败'}
                                  </span>
                                );
                              }
                              if (videoInfo && !videoInfo.hasError) {
                                return (
                                  <>
                                    {videoInfo.loadSpeed && videoInfo.loadSpeed !== '未知' && (
                                      <span className='text-emerald-400/90'>{videoInfo.loadSpeed}</span>
                                    )}
                                    {videoInfo.pingTime > 0 && (
                                      <span>{videoInfo.pingTime}ms</span>
                                    )}
                                  </>
                                );
                              }
                              return null;
                            })()}
                          </div>
                        </div>

                        {/* 右侧：清晰度 / 连通状态微标 */}
                        <div className='shrink-0'>
                          {(() => {
                            const sourceKey = `${source.source}-${source.id}`;
                            const videoInfo = videoInfoMap.get(sourceKey);
                            const isTesting = testingSourceKeys.has(sourceKey);
                            if (isTesting) {
                              return <RefreshCw className='w-3.5 h-3.5 animate-spin text-sky-400' />;
                            }
                            if (videoInfo) {
                              if (videoInfo.hasError || videoInfo.status === 'failed') {
                                return (
                                  <span className='px-2 py-0.5 rounded-full text-[10px] bg-rose-500/10 text-rose-400'>
                                    失败
                                  </span>
                                );
                              }
                              if (videoInfo.quality && videoInfo.quality !== '未知') {
                                return (
                                  <span className='px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/[0.06] dark:bg-white/[0.08] text-gray-700 dark:text-white/80 tabular-nums'>
                                    {videoInfo.quality}
                                  </span>
                                );
                              }
                              if (videoInfo.status === 'ok' || videoInfo.playable) {
                                return (
                                  <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-400'>
                                    <Wifi className='w-2.5 h-2.5' />
                                    可用
                                  </span>
                                );
                              }
                            }
                            return null;
                          })()}
                        </div>
                      </div>
                    );
                  })}
                <div className='shrink-0 mt-auto pt-2 border-t border-gray-400 dark:border-gray-700'>
                  <button
                    onClick={() => {
                      if (videoTitle) {
                        router.push(
                          `/search?q=${encodeURIComponent(videoTitle)}`
                        );
                      }
                    }}
                    className='w-full text-center text-xs text-gray-500 dark:text-gray-400 hover:text-green-500 dark:hover:text-green-400 transition-colors py-2'
                  >
                    影片匹配有误？点击去搜索
                  </button>
                </div>
              </div>
            )}
        </div>
      )}
    </div>
  );
};

export default EpisodeSelector;
