'use client';

import { useState, useEffect } from 'react';
import { 
  TrashIcon, 
  ArrowPathIcon,
  ChartBarIcon,
  ClockIcon,
  ServerIcon,
  DocumentTextIcon,
  FilmIcon,
  MagnifyingGlassIcon,
  FolderIcon,
  VideoCameraIcon,
  PlayIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';

interface CacheStats {
  douban: { count: number; size: number; types: Record<string, number> };
  shortdrama: { count: number; size: number; types: Record<string, number> };
  tmdb: { count: number; size: number; types: Record<string, number> };
  bangumi: { count: number; size: number; types: Record<string, number> };
  danmu: { count: number; size: number };
  search: { count: number; size: number };
  other: { count: number; size: number };
  total: { count: number; size: number };
  timestamp: string;
  formattedSizes: {
    douban: string;
    bangumi: string;
    shortdrama: string;
    tmdb: string;
    danmu: string;
    search: string;
    other: string;
    total: string;
  };
}

interface CacheType {
  key: string;
  name: string;
  description: string;
  icon: React.ComponentType<any>;
  color: string;
}

const CACHE_TYPES: CacheType[] = [
  {
    key: 'douban',
    name: '豆瓣数据',
    description: '电影/电视剧详情、分类、推荐等数据缓存',
    icon: FilmIcon,
    color: 'text-green-600 bg-green-100'
  },
  {
    key: 'bangumi',
    name: 'Bangumi数据',
    description: '新番放送、动漫详情等 Bangumi 数据缓存',
    icon: FilmIcon,
    color: 'text-purple-600 bg-purple-100'
  },
  {
    key: 'shortdrama',
    name: '短剧数据',
    description: '短剧分类、推荐、列表、集数等数据缓存',
    icon: PlayIcon,
    color: 'text-orange-600 bg-orange-100'
  },
  {
    key: 'tmdb',
    name: 'TMDB数据',
    description: 'TMDB演员搜索、作品信息等数据缓存',
    icon: FilmIcon,
    color: 'text-purple-600 bg-purple-100'
  },
  {
    key: 'danmu',
    name: '弹幕数据',
    description: '外部弹幕API获取的弹幕内容缓存',
    icon: DocumentTextIcon,
    color: 'text-blue-600 bg-blue-100'
  }
];

export default function CacheManager() {
  const [stats, setStats] = useState<CacheStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  // 获取缓存统计
  const fetchStats = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/admin/cache');
      if (!response.ok) throw new Error('获取缓存统计失败');
      
      const result = await response.json();
      if (result.success) {
        setStats(result.data);
        setLastRefresh(new Date());
      } else {
        throw new Error(result.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取缓存统计失败');
    } finally {
      setLoading(false);
    }
  };

  // 清理缓存
  const clearCache = async (type: string) => {
    if (!confirm(`确定要清理${CACHE_TYPES.find(t => t.key === type)?.name || type}缓存吗？`)) {
      return;
    }

    setClearing(type);
    setError(null);
    
    try {
      const response = await fetch(`/api/admin/cache?type=${type}`, {
        method: 'DELETE'
      });
      
      if (!response.ok) throw new Error('清理缓存失败');
      
      const result = await response.json();
      if (result.success) {
        // 清理成功后刷新统计
        await fetchStats();
        
        // 显示成功消息
        const message = result.data.message;
        if (typeof window !== 'undefined' && window.dispatchEvent) {
          window.dispatchEvent(new CustomEvent('globalSuccess', {
            detail: { message }
          }));
        }
      } else {
        throw new Error(result.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '清理缓存失败');
    } finally {
      setClearing(null);
    }
  };

  // 清理过期缓存
  const clearExpiredCache = async () => {
    await clearCache('expired');
  };

  // 清理所有缓存
  const clearAllCache = async () => {
    if (!confirm('⚠️ 确定要清理所有缓存吗？这将清除豆瓣、短剧、TMDB、弹幕等所有缓存数据。')) {
      return;
    }
    await clearCache('all');
  };

  // 组件加载时获取统计
  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="space-y-5">
      {/* 顶部刷新条（移除重复标题） */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-gray-500 dark:text-white/45">
          {lastRefresh ? (
            <>
              <ClockIcon className="inline h-3.5 w-3.5 mr-1 align-text-bottom" />
              更新于 {lastRefresh.toLocaleTimeString()}
            </>
          ) : (
            '实时缓存占用统计'
          )}
        </span>
        <button
          type="button"
          onClick={fetchStats}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-gray-700 dark:text-white/85 bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-black/[0.06] dark:border-white/[0.1] rounded-full disabled:opacity-40 transition-colors"
        >
          <ArrowPathIcon className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </button>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-rose-600 dark:text-rose-400">
          <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 总览统计（Apple 极简中性三列 KPI，告别高饱和亮蓝大横幅） */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="rounded-xl p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]">
            <div className="text-xs text-gray-500 dark:text-white/45">缓存项总数</div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight text-gray-900 dark:text-white tabular-nums">
              {stats.total.count}
            </div>
          </div>
          <div className="rounded-xl p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]">
            <div className="text-xs text-gray-500 dark:text-white/45">占用存储空间</div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight text-gray-900 dark:text-white tabular-nums">
              {stats.formattedSizes.total || '0 B'}
            </div>
          </div>
          <div className="rounded-xl p-4 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]">
            <div className="text-xs text-gray-500 dark:text-white/45">缓存类型</div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight text-gray-900 dark:text-white tabular-nums">
              {Object.keys(CACHE_TYPES).length}
            </div>
          </div>
        </div>
      )}

      {/* 缓存类型详情 */}
      {stats && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {CACHE_TYPES.map(cacheType => {
            const typeStats = stats[cacheType.key as keyof typeof stats] as any;
            const Icon = cacheType.icon;
            const sizeText = stats.formattedSizes[cacheType.key as keyof typeof stats.formattedSizes] || '0 B';

            return (
              <div key={cacheType.key} className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] p-4 space-y-3.5">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.07] text-sky-500 dark:text-sky-400 shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                      {cacheType.name}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                      {cacheType.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] text-center">
                    <div className="text-base font-semibold text-gray-900 dark:text-white tabular-nums">
                      {typeStats?.count || 0}
                    </div>
                    <div className="text-[11px] text-gray-500 dark:text-white/45">缓存项</div>
                  </div>
                  <div className="p-3 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] text-center">
                    <div className="text-base font-semibold text-gray-900 dark:text-white tabular-nums">
                      {sizeText}
                    </div>
                    <div className="text-[11px] text-gray-500 dark:text-white/45">存储大小</div>
                  </div>
                </div>

                {typeStats?.types && Object.keys(typeStats.types).length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="text-[11px] font-medium text-gray-500 dark:text-white/50">类型分布</div>
                    {Object.entries(typeStats.types).map(([type, count]) => (
                      <div key={type} className="flex justify-between text-xs">
                        <span className="text-gray-500 dark:text-white/55">{type}</span>
                        <span className="font-mono text-gray-900 dark:text-white/85 tabular-nums">{count as number}</span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => clearCache(cacheType.key)}
                  disabled={clearing === cacheType.key || (typeStats?.count || 0) === 0}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-full disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {clearing === cacheType.key ? (
                    <>
                      <ArrowPathIcon className="h-3.5 w-3.5 animate-spin" />
                      清理中...
                    </>
                  ) : (
                    <>
                      <TrashIcon className="h-3.5 w-3.5" />
                      清理缓存
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 批量操作 */}
      {stats && (
        <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            批量操作
          </h3>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={clearExpiredCache}
              disabled={clearing === 'expired'}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-gray-700 dark:text-white/85 bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-black/[0.06] dark:border-white/[0.1] rounded-full disabled:opacity-40 transition-colors"
            >
              {clearing === 'expired' ? (
                <>
                  <ArrowPathIcon className="h-3.5 w-3.5 animate-spin" />
                  清理中...
                </>
              ) : (
                <>
                  <ClockIcon className="h-3.5 w-3.5" />
                  清理过期缓存
                </>
              )}
            </button>

            <button
              type="button"
              onClick={clearAllCache}
              disabled={clearing === 'all'}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-full disabled:opacity-40 transition-colors"
            >
              {clearing === 'all' ? (
                <>
                  <ArrowPathIcon className="h-3.5 w-3.5 animate-spin" />
                  清理中...
                </>
              ) : (
                <>
                  <TrashIcon className="h-3.5 w-3.5" />
                  清理所有缓存
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-gray-500 dark:text-white/45">
            清理缓存后，相应数据将在下次访问时重新从源站拉取，短时间内可能略微影响加载速度。
          </p>
        </div>
      )}

      {/* 加载状态 */}
      {loading && !stats && (
        <div className="flex items-center justify-center py-12 gap-2.5">
          <ArrowPathIcon className="h-5 w-5 animate-spin text-sky-400" />
          <span className="text-xs text-gray-500 dark:text-white/50">正在获取缓存统计...</span>
        </div>
      )}
    </div>
  );
}