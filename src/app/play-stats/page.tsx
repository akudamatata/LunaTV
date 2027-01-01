'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';
import { Award, ChevronDown, ChevronUp, Globe, Monitor, Smartphone, Tablet } from 'lucide-react';

import { getAuthInfoFromBrowserCookie } from '@/lib/auth';
import { PlayRecord, ReleaseCalendarItem } from '@/lib/types';
import type { WatchingUpdate } from '@/hooks/useWatchingUpdates';

import PageLayout from '@/components/PageLayout';
import VideoCard from '@/components/VideoCard';
import {
  useAdminStatsQuery,
  useUserStatsQuery,
  usePlayStatsWatchingUpdatesQuery,
  useUpcomingReleasesQuery,
  useInvalidatePlayStats,
} from '@/hooks/usePlayStatsQueries';

// 用户等级系统（克制中性样式，无 emoji）
const USER_LEVELS = [
  { level: 1, name: "新星观众", icon: "", minLogins: 1, maxLogins: 9, description: "刚刚开启观影之旅", gradient: "from-zinc-500 to-zinc-600" },
  { level: 2, name: "常客影迷", icon: "", minLogins: 10, maxLogins: 49, description: "热爱电影的观众", gradient: "from-zinc-500 to-zinc-700" },
  { level: 3, name: "资深观众", icon: "", minLogins: 50, maxLogins: 199, description: "对剧集有独特品味", gradient: "from-zinc-400 to-zinc-600" },
  { level: 4, name: "影院达人", icon: "", minLogins: 200, maxLogins: 499, description: "深度电影爱好者", gradient: "from-zinc-300 to-zinc-500" },
  { level: 5, name: "观影专家", icon: "", minLogins: 500, maxLogins: 999, description: "拥有丰富观影经验", gradient: "from-zinc-200 to-zinc-400" },
  { level: 6, name: "传奇影神", icon: "", minLogins: 1000, maxLogins: 2999, description: "影视界的传奇人物", gradient: "from-zinc-100 to-zinc-300" },
  { level: 7, name: "殿堂影帝", icon: "", minLogins: 3000, maxLogins: 9999, description: "影视殿堂的至尊", gradient: "from-white to-zinc-300" },
  { level: 8, name: "永恒之光", icon: "", minLogins: 10000, maxLogins: Infinity, description: "永恒闪耀的观影之光", gradient: "from-white to-zinc-200" }
];

function calculateUserLevel(loginCount: number) {
  // 0次登录的特殊处理
  if (loginCount === 0) {
    return {
      level: 0,
      name: "待激活",
      icon: "",
      minLogins: 0,
      maxLogins: 0,
      description: "尚未开始观影之旅",
      gradient: "from-zinc-500 to-zinc-600"
    };
  }

  for (const level of USER_LEVELS) {
    if (loginCount >= level.minLogins && loginCount <= level.maxLogins) {
      return level;
    }
  }
  return USER_LEVELS[USER_LEVELS.length - 1];
}

function formatLoginDisplay(loginCount: number) {
  const userLevel = calculateUserLevel(loginCount);

  return {
    isSimple: false,
    level: userLevel,
    displayCount: loginCount === 0 ? '0' :
                  loginCount > 10000 ? '10000+' :
                  loginCount > 1000 ? `${Math.floor(loginCount / 1000)}k+` :
                  loginCount.toString()
  };
}

import { PlayStatsResult } from '@/app/api/admin/play-stats/route';

const PlayStatsPage: React.FC = () => {
  const router = useRouter();
  const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());
  const [authInfo, setAuthInfo] = useState<{ username?: string; role?: string } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [showWatchingUpdates, setShowWatchingUpdates] = useState(false);
  const [activeTab, setActiveTab] = useState<'admin' | 'personal'>('admin'); // 新增Tab状态

  // 🚀 TanStack Query - 管理员统计数据
  const {
    data: statsData = null,
    error: adminError,
    isLoading: adminLoading,
  } = useAdminStatsQuery(!!authInfo && isAdmin);

  // 🚀 TanStack Query - 用户个人统计数据
  const {
    data: userStats = null,
    error: userError,
    isLoading: userLoading,
  } = useUserStatsQuery(!!authInfo);

  // 🚀 TanStack Query - 追番更新
  const {
    data: watchingUpdates = null,
  } = usePlayStatsWatchingUpdatesQuery(!!authInfo);

  // 🚀 TanStack Query - 即将上映
  const {
    data: upcomingReleases = [],
    isLoading: upcomingLoading,
  } = useUpcomingReleasesQuery(!!authInfo);

  // 🚀 TanStack Query - 刷新所有数据
  const invalidatePlayStats = useInvalidatePlayStats();

  // 兼容旧代码的loading和error状态
  const loading = isAdmin ? (adminLoading || userLoading) : userLoading;
  const error = adminError?.message || userError?.message || null;
  const upcomingInitialized = !upcomingLoading;

  // 检查用户权限
  useEffect(() => {
    const auth = getAuthInfoFromBrowserCookie();
    if (!auth || !auth.username) {
      router.push('/login');
      return;
    }

    setAuthInfo(auth);
    const adminRole = auth.role === 'admin' || auth.role === 'owner';
    setIsAdmin(adminRole);
  }, [router]);

  // 时间格式化函数
  const formatTime = (seconds: number): string => {
    if (seconds === 0) return '00:00';

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = Math.round(seconds % 60);

    if (hours === 0) {
      return `${minutes.toString().padStart(2, '0')}:${remainingSeconds
        .toString()
        .padStart(2, '0')}`;
    } else {
      return `${hours.toString().padStart(2, '0')}:${minutes
        .toString()
        .padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    }
  };

  const formatDateTime = (timestamp: number): string => {
    if (!timestamp) return '未知时间';

    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return '时间格式错误';

    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
    });
  };

  // 🚀 数据获取由 TanStack Query 自动管理

  // 清理过期缓存
  const cleanExpiredCache = useCallback(() => {
    const CACHE_DURATION = 2 * 60 * 60 * 1000; // 2小时
    const now = Date.now();

    // 检查即将上映缓存
    const cacheTimeKey = 'upcoming_releases_cache_time';
    const cachedTime = localStorage.getItem(cacheTimeKey);

    if (cachedTime) {
      const age = now - parseInt(cachedTime);
      if (age >= CACHE_DURATION) {
        localStorage.removeItem('upcoming_releases_cache');
        localStorage.removeItem(cacheTimeKey);
        console.log('已清理过期的即将上映缓存');
      }
    }

    // 清理其他可能过期的缓存项
    const keysToCheck = [
      'moontv_watching_updates',
      'moontv_last_update_check',
      'release_calendar_all_data',
      'release_calendar_all_data_time'
    ];

    // 检查追番更新缓存（这个有不同的过期时间）
    const watchingUpdateTime = localStorage.getItem('moontv_last_update_check');
    if (watchingUpdateTime) {
      const WATCHING_CACHE_DURATION = 30 * 60 * 1000; // 30分钟
      const age = now - parseInt(watchingUpdateTime);
      if (age >= WATCHING_CACHE_DURATION) {
        localStorage.removeItem('moontv_watching_updates');
        localStorage.removeItem('moontv_last_update_check');
        console.log('已清理过期的追番更新缓存');
      }
    }

    // 检查发布日历缓存
    keysToCheck.forEach(key => {
      if (key.endsWith('_time')) {
        const timeStr = localStorage.getItem(key);
        if (timeStr) {
          const age = now - parseInt(timeStr);
          if (age >= CACHE_DURATION) {
            const dataKey = key.replace('_time', '');
            localStorage.removeItem(dataKey);
            localStorage.removeItem(key);
            console.log(`已清理过期缓存: ${dataKey}`);
          }
        }
      }
    });
  }, []);

  // 🚀 即将上映由 TanStack Query 自动管理

  // 处理刷新按钮点击
  const handleRefreshClick = async () => {
    console.log('刷新按钮被点击');
    try {
      await invalidatePlayStats();
      console.log('所有数据已刷新');
    } catch (error) {
      console.error('刷新数据失败:', error);
    }
  };

  // 切换用户详情展开状态（仅管理员）
  const toggleUserExpanded = (username: string) => {
    setExpandedUsers((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(username)) {
        newSet.delete(username);
      } else {
        newSet.add(username);
      }
      return newSet;
    });
  };

  // 获取进度百分比
  const getProgressPercentage = (
    playTime: number,
    totalTime: number
  ): number => {
    if (!totalTime || totalTime === 0) return 0;
    return Math.min(Math.round((playTime / totalTime) * 100), 100);
  };

  // 跳转到播放页面
  const handlePlayRecord = (record: PlayRecord) => {
    const searchTitle = record.search_title || record.title;
    const params = new URLSearchParams({
      title: record.title,
      year: record.year,
      stitle: searchTitle,
      stype: record.total_episodes > 1 ? 'tv' : 'movie',
    });

    router.push(`/play?${params.toString()}`);
  };

  // 检查是否支持播放统计
  const storageType =
    typeof window !== 'undefined' && (window as any).RUNTIME_CONFIG?.STORAGE_TYPE
      ? (window as any).RUNTIME_CONFIG.STORAGE_TYPE
      : 'localstorage';

  // 🚀 数据获取由 TanStack Query 的 enabled 选项自动控制
  // 当 authInfo 和 isAdmin 变化时，queries 自动重新执行

  // 处理401重定向
  useEffect(() => {
    if (adminError?.message === 'UNAUTHORIZED' || userError?.message === 'UNAUTHORIZED') {
      router.push('/login');
    }
  }, [adminError, userError, router]);

  // 监听播放记录更新事件，刷新追番数据
  useEffect(() => {
    if (!authInfo) return;

    let updateTimeout: ReturnType<typeof setTimeout> | null = null;
    const handlePlayRecordsUpdate = () => {
      console.log('播放记录更新，重新检查 watchingUpdates');

      // 🔧 防抖：避免无限循环，1秒内只执行一次
      if (updateTimeout) {
        console.log('⏸️ 防抖：跳过本次更新请求');
        return;
      }

      updateTimeout = setTimeout(() => {
        updateTimeout = null;
      }, 1000);

      invalidatePlayStats();
    };

    window.addEventListener('playRecordsUpdated', handlePlayRecordsUpdate);

    return () => {
      window.removeEventListener('playRecordsUpdated', handlePlayRecordsUpdate);
      if (updateTimeout) {
        clearTimeout(updateTimeout);
      }
    };
  }, [authInfo, invalidatePlayStats]);

  // 处理追番更新卡片点击
  const handleWatchingUpdatesClick = () => {
    console.log('点击追番卡片，watchingUpdates:', watchingUpdates);
    console.log('updatedCount:', watchingUpdates?.updatedCount);
    console.log('continueWatchingCount:', watchingUpdates?.continueWatchingCount);

    if (watchingUpdates && ((watchingUpdates.updatedCount || 0) > 0 || (watchingUpdates.continueWatchingCount || 0) > 0)) {
      console.log('条件满足，显示弹窗');
      setShowWatchingUpdates(true);
      console.log('setShowWatchingUpdates(true) 已调用');

      // 强制刷新状态
      setTimeout(() => {
        setShowWatchingUpdates(prev => {
          console.log('强制状态更新，当前值:', prev);
          return true;
        });
      }, 100);
    } else {
      console.log('条件不满足，不显示弹窗');
    }
  };

  // 测试函数：强制显示弹窗
  const forceShowPopup = () => {
    console.log('强制显示弹窗');
    setShowWatchingUpdates(true);
  };

  // 关闭追番更新详情
  const handleCloseWatchingUpdates = () => {
    setShowWatchingUpdates(false);
  };

  // 格式化更新时间
  const formatLastUpdate = (timestamp: number): string => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / (1000 * 60));

    if (minutes < 1) return '刚刚更新';
    if (minutes < 60) return `${minutes}分钟前`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}小时前`;

    const days = Math.floor(hours / 24);
    return `${days}天前`;
  };

  // 监听滚动位置，显示/隐藏回到顶部按钮
  useEffect(() => {
    // 获取滚动位置的函数
    const getScrollTop = () => {
      return document.body.scrollTop || document.documentElement.scrollTop || 0;
    };

    // 滚动事件处理
    const handleScroll = () => {
      const scrollTop = getScrollTop();
      setShowBackToTop(scrollTop > 300);
    };

    // 监听 body 元素的滚动事件（参考搜索页面的实现方式）
    document.body.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      document.body.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // 返回顶部功能
  const scrollToTop = () => {
    try {
      // 根据搜索页面的调试结果，真正的滚动容器是 document.body
      document.body.scrollTo({
        top: 0,
        behavior: 'smooth',
      });
    } catch (error) {
      // 如果平滑滚动完全失败，使用立即滚动
      document.body.scrollTop = 0;
    }
  };

  // 未授权时显示加载
  if (!authInfo) {
    return (
      <PageLayout activePath="/play-stats">
        <div className='text-center py-12'>
          <div className='inline-flex items-center space-x-2 text-gray-600 dark:text-gray-400'>
            <svg
              className='w-6 h-6 animate-spin'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth='2'
                d='M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15'
              />
            </svg>
            <span>检查权限中...</span>
          </div>
        </div>
      </PageLayout>
    );
  }

  if (loading) {
    return (
      <PageLayout activePath="/play-stats">
        <div className='text-center py-12'>
          <div className='inline-flex items-center space-x-2 text-gray-600 dark:text-gray-400'>
            <svg
              className='w-6 h-6 animate-spin'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth='2'
                d='M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15'
              />
            </svg>
            <span>正在加载{isAdmin ? '播放统计' : '个人统计'}...</span>
          </div>
        </div>
      </PageLayout>
    );
  }

  if (storageType === 'localstorage') {
    return (
      <PageLayout activePath="/play-stats">
        <div className='max-w-6xl mx-auto px-4 py-8 pb-40 md:pb-safe-bottom'>
          <div className='mb-8'>
            <h1 className='text-3xl font-bold text-gray-900 dark:text-white'>
              {isAdmin ? '播放统计' : '个人统计'}
            </h1>
            <p className='text-gray-600 dark:text-gray-400 mt-2'>
              {isAdmin ? '查看用户播放数据和趋势分析' : '查看您的个人播放记录和统计'}
            </p>
          </div>

          <div className='p-6 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800'>
            <div className='flex items-center space-x-3'>
              <div className='text-yellow-600 dark:text-yellow-400'>
                <svg
                  className='w-6 h-6'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth='2'
                    d='M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z'
                  />
                </svg>
              </div>
              <div>
                <h3 className='text-lg font-semibold text-yellow-800 dark:text-yellow-300'>
                  统计功能不可用
                </h3>
                <p className='text-yellow-700 dark:text-yellow-400 mt-1'>
                  当前使用本地存储模式（localStorage），不支持统计功能。
                  <br />
                  如需使用此功能，请配置 Redis 或 Upstash 数据库存储。
                </p>
              </div>
            </div>
          </div>
        </div>
      </PageLayout>
    );
  }

  // 管理员统计页面渲染
  if (isAdmin && statsData && userStats) {
    return (
      <PageLayout activePath="/play-stats">
        <div className='max-w-7xl mx-auto px-4 pt-8 sm:pt-10 pb-40 md:pb-safe-bottom'>
          {/* 页面标题和描述 */}
          <header className='mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4'>
            <div>
              <h1 className='text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white'>
                播放统计
              </h1>
              <p className='mt-1 text-sm text-gray-500 dark:text-gray-400'>
                {activeTab === 'admin' ? '全站播放数据与活跃概览' : '个人观影记录与时长统计'}
              </p>
            </div>

            <div className='flex items-center gap-3'>
              {/* Apple 风格分段选择器 */}
              <div className='inline-flex items-center bg-gray-100/90 dark:bg-white/[0.06] border border-gray-200/70 dark:border-white/10 rounded-full p-1'>
                <button
                  onClick={() => setActiveTab('admin')}
                  className={`px-4 py-1.5 text-sm font-medium rounded-full transition-[background-color,color,box-shadow] duration-200 ${
                    activeTab === 'admin'
                      ? 'bg-white dark:bg-white/15 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  全站统计
                </button>
                <button
                  onClick={() => setActiveTab('personal')}
                  className={`px-4 py-1.5 text-sm font-medium rounded-full transition-[background-color,color,box-shadow] duration-200 ${
                    activeTab === 'personal'
                      ? 'bg-white dark:bg-white/15 text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  我的统计
                </button>
              </div>

              {/* 刷新按钮 */}
              <button
                onClick={handleRefreshClick}
                disabled={loading}
                className='inline-flex items-center gap-1.5 px-3.5 py-2 bg-gray-900/[0.06] hover:bg-gray-900/[0.1] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] disabled:opacity-50 text-gray-800 dark:text-gray-100 text-sm font-medium rounded-full transition-[background-color,transform] duration-200 active:scale-[0.97]'
              >
                <svg
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth='2'
                  d='M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15'
                />
              </svg>
              <span>{loading ? '刷新中...' : '刷新'}</span>
            </button>
            </div>
          </header>

          {/* 错误提示 */}
          {error && (
            <div className='mb-8 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800'>
              <div className='flex items-center space-x-3'>
                <div className='text-red-600 dark:text-red-400'>
                  <svg
                    className='w-5 h-5'
                    fill='none'
                    stroke='currentColor'
                    viewBox='0 0 24 24'
                  >
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth='2'
                      d='M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
                    />
                  </svg>
                </div>
                <div>
                  <h4 className='text-sm font-medium text-red-800 dark:text-red-300'>
                    获取统计数据失败
                  </h4>
                  <p className='text-red-700 dark:text-red-400 text-sm mt-1'>
                    {error}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Tab 内容 */}
          {activeTab === 'admin' ? (
            /* 全站统计内容（Apple Health / Settings 风格） */
            (() => {
              const maxDailyWatch = Math.max(
                1,
                ...statsData.dailyStats.map((d) => d.watchTime || 0)
              );
              const maxDailyNewUsers = Math.max(
                1,
                ...statsData.registrationStats.registrationTrend.map((d) => d.newUsers || 0)
              );
              const maxActive = Math.max(
                1,
                statsData.activeUsers.monthly || 0,
                statsData.activeUsers.weekly || 0,
                statsData.activeUsers.daily || 0
              );
              const totalSourceCount = Math.max(
                1,
                statsData.topSources.reduce((acc, s) => acc + (s.count || 0), 0)
              );
              const maxSourceCount = Math.max(
                1,
                ...statsData.topSources.map((s) => s.count || 0)
              );

              return (
                <div className='space-y-6'>
                  {/* 主次层级 KPI 概览 */}
                  <div className='space-y-3'>
                    <div className='grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4'>
                      {[
                        { label: '总观看时长', value: formatTime(statsData.totalWatchTime) },
                        { label: '总播放次数', value: statsData.totalPlays.toLocaleString() },
                        { label: '总用户数', value: statsData.totalUsers.toLocaleString() },
                        { label: '日活跃用户', value: statsData.activeUsers.daily.toLocaleString() },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className='p-5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]'
                        >
                          <div className='text-xs font-medium text-gray-500 dark:text-white/45'>
                            {kpi.label}
                          </div>
                          <div className='mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white tabular-nums'>
                            {kpi.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* 辅助指标分组条 */}
                    <div className='grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-black/[0.06] dark:divide-white/[0.08] rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]'>
                      {[
                        { label: '人均观看时长', value: formatTime(statsData.avgWatchTimePerUser) },
                        { label: '人均播放次数', value: `${Math.round(statsData.avgPlaysPerUser)} 次` },
                        { label: '今日新增用户', value: `${statsData.registrationStats.todayNewUsers} 人` },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className='flex items-center justify-between px-5 py-3.5'
                        >
                          <span className='text-xs text-gray-500 dark:text-white/45'>
                            {item.label}
                          </span>
                          <span className='text-sm font-medium text-gray-900 dark:text-white/90 tabular-nums'>
                            {item.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 趋势与活跃度（极简柱状图与占比条） */}
                  <div className='grid grid-cols-1 lg:grid-cols-3 gap-4'>
                    {/* 近7天播放趋势 */}
                    <div className='p-5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] flex flex-col'>
                      <div className='flex items-center justify-between mb-5'>
                        <h3 className='text-sm font-medium text-gray-900 dark:text-white'>
                          近 7 天播放趋势
                        </h3>
                        <span className='text-[11px] text-gray-400 dark:text-white/40 tabular-nums'>
                          按时长
                        </span>
                      </div>
                      <div className='flex items-end gap-2 h-32 mt-auto'>
                        {statsData.dailyStats.map((stat) => {
                          const pct = Math.max(4, Math.round(((stat.watchTime || 0) / maxDailyWatch) * 100));
                          const isPeak = stat.watchTime === maxDailyWatch && maxDailyWatch > 1;
                          return (
                            <div
                              key={stat.date}
                              className='flex-1 flex flex-col items-center gap-2 h-full justify-end group'
                              title={`${formatDate(stat.date)} · ${formatTime(stat.watchTime)} · ${stat.plays} 次`}
                            >
                              <span className='text-[10px] text-gray-400 dark:text-white/35 tabular-nums opacity-0 group-hover:opacity-100 transition-opacity'>
                                {stat.plays}
                              </span>
                              <div className='w-full flex-1 flex items-end'>
                                <div
                                  className={`w-full rounded-t-md transition-all duration-300 ${
                                    isPeak
                                      ? 'bg-gray-900 dark:bg-white'
                                      : 'bg-black/15 dark:bg-white/20 group-hover:bg-black/30 dark:group-hover:bg-white/40'
                                  }`}
                                  style={{ height: `${stat.watchTime > 0 ? pct : 3}%` }}
                                />
                              </div>
                              <span className='text-[10px] text-gray-400 dark:text-white/40 tabular-nums'>
                                {formatDate(stat.date)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 近7天注册趋势 */}
                    <div className='p-5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] flex flex-col'>
                      <div className='flex items-center justify-between mb-5'>
                        <h3 className='text-sm font-medium text-gray-900 dark:text-white'>
                          近 7 天注册趋势
                        </h3>
                        <span className='text-[11px] text-gray-400 dark:text-white/40 tabular-nums'>
                          新增人数
                        </span>
                      </div>
                      <div className='flex items-end gap-2 h-32 mt-auto'>
                        {statsData.registrationStats.registrationTrend.map((stat) => {
                          const pct = Math.max(4, Math.round(((stat.newUsers || 0) / maxDailyNewUsers) * 100));
                          const isPeak = stat.newUsers === maxDailyNewUsers && stat.newUsers > 0;
                          return (
                            <div
                              key={stat.date}
                              className='flex-1 flex flex-col items-center gap-2 h-full justify-end group'
                              title={`${formatDate(stat.date)} · ${stat.newUsers} 人`}
                            >
                              <span className={`text-[10px] tabular-nums ${stat.newUsers > 0 ? 'text-gray-600 dark:text-white/70' : 'text-transparent'}`}>
                                {stat.newUsers}
                              </span>
                              <div className='w-full flex-1 flex items-end'>
                                <div
                                  className={`w-full rounded-t-md transition-all duration-300 ${
                                    isPeak
                                      ? 'bg-gray-900 dark:bg-white'
                                      : 'bg-black/15 dark:bg-white/20 group-hover:bg-black/30 dark:group-hover:bg-white/40'
                                  }`}
                                  style={{ height: `${stat.newUsers > 0 ? pct : 3}%` }}
                                />
                              </div>
                              <span className='text-[10px] text-gray-400 dark:text-white/40 tabular-nums'>
                                {formatDate(stat.date)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 用户活跃度统计 */}
                    <div className='p-5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between'>
                      <div>
                        <h3 className='text-sm font-medium text-gray-900 dark:text-white mb-5'>
                          用户活跃度
                        </h3>
                        <div className='space-y-4'>
                          {[
                            { label: '日活跃 (DAU)', value: statsData.activeUsers.daily },
                            { label: '周活跃 (WAU)', value: statsData.activeUsers.weekly },
                            { label: '月活跃 (MAU)', value: statsData.activeUsers.monthly },
                          ].map((row) => {
                            const widthPct = Math.max(
                              row.value > 0 ? 4 : 0,
                              Math.round((row.value / maxActive) * 100)
                            );
                            return (
                              <div key={row.label} className='space-y-1.5'>
                                <div className='flex items-center justify-between text-xs'>
                                  <span className='text-gray-500 dark:text-white/55'>
                                    {row.label}
                                  </span>
                                  <span className='font-medium text-gray-900 dark:text-white tabular-nums'>
                                    {row.value}
                                  </span>
                                </div>
                                <div className='h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden'>
                                  <div
                                    className='h-full rounded-full bg-gray-900 dark:bg-white/85 transition-all duration-500'
                                    style={{ width: `${widthPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <p className='mt-5 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] text-[11px] text-gray-400 dark:text-white/40'>
                        口径：周期内有播放记录的去重用户
                      </p>
                    </div>
                  </div>

                  {/* 热门视频来源（比例条排行） */}
                  <div className='p-5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]'>
                    <div className='flex items-center justify-between mb-4'>
                      <h3 className='text-sm font-medium text-gray-900 dark:text-white'>
                        热门视频来源
                      </h3>
                      <span className='text-[11px] text-gray-400 dark:text-white/40 tabular-nums'>
                        共 {totalSourceCount} 次播放
                      </span>
                    </div>
                    <div className='space-y-3'>
                      {statsData.topSources.map((source, index) => {
                        const barPct = Math.max(2, Math.round((source.count / maxSourceCount) * 100));
                        const sharePct = Math.round((source.count / totalSourceCount) * 100);
                        return (
                          <div key={source.source} className='grid grid-cols-[20px_minmax(90px,160px)_1fr_auto] items-center gap-3'>
                            <span className='text-xs text-gray-400 dark:text-white/35 tabular-nums font-medium'>
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className='text-sm text-gray-900 dark:text-white/90 truncate'>
                              {source.source}
                            </span>
                            <div className='h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden'>
                              <div
                                className='h-full rounded-full bg-gray-800 dark:bg-white/75 transition-all duration-500'
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                            <span className='text-xs text-gray-500 dark:text-white/55 tabular-nums whitespace-nowrap'>
                              {source.count} 次 · {sharePct}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 用户播放统计 */}
                  <div>
                    <div className='flex items-center justify-between mb-3'>
                      <h3 className='text-base font-semibold tracking-tight text-gray-900 dark:text-white'>
                        用户播放统计
                      </h3>
                      <span className='text-xs text-gray-400 dark:text-white/40 tabular-nums'>
                        {statsData.userStats.length} 位用户
                      </span>
                    </div>
                    <div className='space-y-2.5'>
                      {statsData.userStats.map((userStat) => {
                        const isExpanded = expandedUsers.has(userStat.username);
                        const loginCount = userStat.loginCount || 0;
                        const loginDisplay = formatLoginDisplay(loginCount);
                        const deviceType = (userStat as any).lastLoginDevice;
                        const DeviceIcon =
                          deviceType === 'mobile'
                            ? Smartphone
                            : deviceType === 'tablet'
                              ? Tablet
                              : Monitor;

                        return (
                          <div
                            key={userStat.username}
                            className='rounded-2xl overflow-hidden bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]'
                          >
                            {/* 收起态：精简两栏 */}
                            <div
                              className='px-4 sm:px-5 py-3.5 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors'
                              onClick={() => toggleUserExpanded(userStat.username)}
                            >
                              <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3'>
                                <div className='flex items-center gap-3 min-w-0'>
                                  <div className='w-9 h-9 shrink-0 rounded-full bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center'>
                                    <span className='text-xs font-semibold text-gray-700 dark:text-white/90'>
                                      {userStat.username.charAt(0).toUpperCase()}
                                    </span>
                                  </div>
                                  <div className='min-w-0'>
                                    <div className='flex items-center gap-2'>
                                      <h5 className='text-sm font-medium text-gray-900 dark:text-white truncate'>
                                        {userStat.username}
                                      </h5>
                                      <span className='hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.07] text-[11px] text-gray-600 dark:text-white/60 shrink-0'>
                                        <Award className='w-3 h-3 opacity-70' strokeWidth={1.75} />
                                        {loginDisplay.level.name}
                                      </span>
                                    </div>
                                    <p className='text-xs text-gray-500 dark:text-white/45 truncate mt-0.5'>
                                      最后播放 {userStat.lastPlayTime ? formatDateTime(userStat.lastPlayTime) : '从未播放'}
                                      {userStat.mostWatchedSource ? ` · ${userStat.mostWatchedSource}` : ''}
                                    </p>
                                  </div>
                                </div>

                                {/* 右侧整齐指标 */}
                                <div className='flex items-center justify-between sm:justify-end gap-5 pl-12 sm:pl-0 shrink-0'>
                                  <div className='text-left sm:text-right'>
                                    <div className='text-sm font-medium text-gray-900 dark:text-white tabular-nums'>
                                      {formatTime(userStat.totalWatchTime)}
                                    </div>
                                    <div className='text-[11px] text-gray-400 dark:text-white/40'>
                                      总观看时长
                                    </div>
                                  </div>
                                  <div className='text-left sm:text-right'>
                                    <div className='text-sm font-medium text-gray-900 dark:text-white tabular-nums'>
                                      {userStat.totalPlays}
                                    </div>
                                    <div className='text-[11px] text-gray-400 dark:text-white/40'>
                                      播放次数
                                    </div>
                                  </div>
                                  <div className='text-left sm:text-right'>
                                    <div className='text-sm font-medium text-gray-900 dark:text-white tabular-nums'>
                                      {formatTime(userStat.avgWatchTime)}
                                    </div>
                                    <div className='text-[11px] text-gray-400 dark:text-white/40'>
                                      平均时长
                                    </div>
                                  </div>
                                  <ChevronDown
                                    className={`w-4 h-4 text-gray-400 dark:text-white/40 transition-transform duration-200 ${
                                      isExpanded ? 'rotate-180' : ''
                                    }`}
                                    strokeWidth={1.75}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* 展开态：多列网格元信息 + 播放记录 */}
                            {isExpanded && (
                              <div className='px-4 sm:px-5 py-4 bg-black/[0.02] dark:bg-black/20 border-t border-black/[0.06] dark:border-white/[0.06] space-y-4'>
                                <div className='grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs'>
                                  <div className='p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06]'>
                                    <div className='text-gray-400 dark:text-white/40 mb-1'>最近登录</div>
                                    <div className='text-gray-800 dark:text-white/85 tabular-nums'>
                                      {userStat.lastLoginTime !== userStat.createdAt
                                        ? formatDateTime(userStat.lastLoginTime)
                                        : '注册时'}
                                    </div>
                                  </div>
                                  <div className='p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06]'>
                                    <div className='text-gray-400 dark:text-white/40 mb-1'>注册天数 / 登录次数</div>
                                    <div className='text-gray-800 dark:text-white/85 tabular-nums'>
                                      {userStat.registrationDays} 天 · {loginCount === 0 ? '未登录' : `${loginDisplay.displayCount} 次`}
                                    </div>
                                  </div>
                                  {(userStat as any).lastLoginIp && (
                                    <div className='p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06]'>
                                      <div className='text-gray-400 dark:text-white/40 mb-1 flex items-center gap-1'>
                                        <Globe className='w-3 h-3' strokeWidth={1.75} />
                                        <span>IP / 归属</span>
                                      </div>
                                      <div className='text-gray-800 dark:text-white/85 font-mono truncate'>
                                        {(userStat as any).lastLoginIp}
                                        {(userStat as any).lastLoginLocation ? ` · ${(userStat as any).lastLoginLocation}` : ''}
                                      </div>
                                    </div>
                                  )}
                                  {deviceType && (
                                    <div className='p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06]'>
                                      <div className='text-gray-400 dark:text-white/40 mb-1 flex items-center gap-1'>
                                        <DeviceIcon className='w-3 h-3' strokeWidth={1.75} />
                                        <span>设备环境</span>
                                      </div>
                                      <div className='text-gray-800 dark:text-white/85 truncate'>
                                        {[(userStat as any).lastLoginOs, (userStat as any).lastLoginBrowser].filter(Boolean).join(' · ') || '未知设备'}
                                      </div>
                                    </div>
                                  )}
                                </div>
                                {userStat.recentRecords.length > 0 ? (
                                  <>
                                    <h6 className='text-xs font-medium text-gray-500 dark:text-white/50'>
                                      最近播放记录 (最多显示 10 条)
                                    </h6>
                                    <div className='grid grid-cols-1 lg:grid-cols-2 gap-3'>
                                {userStat.recentRecords.map((record: any) => (
                                  <div
                                    key={record.title + record.save_time}
                                    className='flex items-center space-x-4 p-3 bg-white dark:bg-gray-800 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors'
                                    onClick={() => handlePlayRecord(record)}
                                  >
                                    <div className='shrink-0 w-12 h-16 bg-gray-200 dark:bg-gray-700 rounded overflow-hidden'>
                                      {record.cover ? (
                                        <Image
                                          src={record.cover}
                                          alt={record.title}
                                          width={48}
                                          height={64}
                                          className='w-full h-full object-cover'
                                          onError={(e) => {
                                            (
                                              e.target as HTMLImageElement
                                            ).style.display = 'none';
                                          }}
                                        />
                                      ) : (
                                        <div className='w-full h-full flex items-center justify-center text-gray-400 dark:text-gray-500'>
                                          <svg
                                            className='w-6 h-6'
                                            fill='none'
                                            stroke='currentColor'
                                            viewBox='0 0 24 24'
                                          >
                                            <path
                                              strokeLinecap='round'
                                              strokeLinejoin='round'
                                              strokeWidth='2'
                                              d='M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m0 0V1a1 1 0 011-1h2a1 1 0 011 1v18a1 1 0 01-1 1H4a1 1 0 01-1-1V1a1 1 0 011-1h2a1 1 0 011 1v3'
                                            />
                                          </svg>
                                        </div>
                                      )}
                                    </div>
                                    <div className='flex-1 min-w-0'>
                                      <h6 className='text-sm font-medium text-gray-900 dark:text-gray-100 truncate'>
                                        {record.title}
                                      </h6>
                                      <p className='text-xs text-gray-500 dark:text-gray-400 mt-1'>
                                        来源: {record.source_name} | 年份:{' '}
                                        {record.year}
                                      </p>
                                      <p className='text-xs text-gray-500 dark:text-gray-400'>
                                        第 {record.index} 集 / 共{' '}
                                        {record.total_episodes} 集
                                      </p>
                                      <div className='mt-2'>
                                        <div className='flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-1'>
                                          <span>播放进度</span>
                                          <span>
                                            {formatTime(record.play_time)} /{' '}
                                            {formatTime(record.total_time)} (
                                            {getProgressPercentage(
                                              record.play_time,
                                              record.total_time
                                            )}
                                            %)
                                          </span>
                                        </div>
                                        <div className='w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5'>
                                          <div
                                            className='bg-blue-500 h-1.5 rounded-full transition-all duration-300'
                                            style={{
                                              width: `${getProgressPercentage(
                                                record.play_time,
                                                record.total_time
                                              )}%`,
                                            }}
                                          ></div>
                                        </div>
                                      </div>
                                    </div>
                                    <div className='shrink-0 text-right'>
                                      <div className='text-xs text-gray-500 dark:text-gray-400'>
                                        {formatDateTime(record.save_time)}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </>
                          ) : (
                            <div className='text-center py-8 text-gray-500 dark:text-gray-400'>
                              <svg
                                className='w-12 h-12 mx-auto mb-4 text-gray-300 dark:text-gray-600'
                                fill='none'
                                stroke='currentColor'
                                viewBox='0 0 24 24'
                              >
                                <path
                                  strokeLinecap='round'
                                  strokeLinejoin='round'
                                  strokeWidth='2'
                                  d='M9.172 16.172a4 4 0 015.656 0M9 12h6m-6-4h6m2 5.291A7.962 7.962 0 0012 15c-2.239 0-4.236.18-6.101.532C4.294 15.661 4 16.28 4 16.917V19a2 2 0 002 2h12a2 2 0 002-2v-2.083c0-.636-.293-1.256-.899-1.385A7.962 7.962 0 0012 15z'
                                />
                              </svg>
                              <p>该用户暂无播放记录</p>
                            </div>
                          )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            /* 个人统计内容 */
            <>
              {/* 个人统计概览 */}
              <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 mb-8'>
                <div className='p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800'>
                  <div className='text-2xl font-bold text-blue-800 dark:text-blue-300'>
                    {formatTime(userStats.totalWatchTime)}
                  </div>
                  <div className='text-sm text-blue-600 dark:text-blue-400'>
                    总观看时长
                  </div>
                </div>
                <div className='p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800'>
                  <div className='text-2xl font-bold text-green-800 dark:text-green-300'>
                    {userStats.registrationDays || 0}
                  </div>
                  <div className='text-sm text-green-600 dark:text-green-400'>
                    注册天数
                  </div>
                </div>
                <div className='p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800'>
                  <div className='text-2xl font-bold text-orange-800 dark:text-orange-300'>
                    {userStats.loginDays || 0}
                  </div>
                  <div className='text-sm text-orange-600 dark:text-orange-400'>
                    登录天数
                  </div>
                </div>
                <div className='p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800'>
                  <div className='text-2xl font-bold text-purple-800 dark:text-purple-300'>
                    {userStats.totalMovies || userStats.totalPlays || 0}
                  </div>
                  <div className='text-sm text-purple-600 dark:text-purple-400'>
                    观看影片
                  </div>
                </div>
                <div className='p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg border border-indigo-200 dark:border-indigo-800'>
                  <div className='text-2xl font-bold text-indigo-800 dark:text-indigo-300'>
                    {userStats.totalPlays}
                  </div>
                  <div className='text-sm text-indigo-600 dark:text-indigo-400'>
                    总播放次数
                  </div>
                </div>
                <div className='p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800'>
                  <div className='text-2xl font-bold text-yellow-800 dark:text-yellow-300'>
                    {formatTime(userStats.avgWatchTime)}
                  </div>
                  <div className='text-sm text-yellow-600 dark:text-yellow-400'>
                    平均观看时长
                  </div>
                </div>
                <div className='p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800'>
                  {(() => {
                    const loginCount = userStats.loginCount || 0;
                    const loginDisplay = formatLoginDisplay(loginCount);

                    return (
                      <div className="space-y-2">
                        <div className='flex items-center gap-2'>
                          <span className="text-2xl shrink-0">{loginDisplay.level.icon}</span>
                          <div className="flex-1 min-w-0">
                            <div className="text-base font-bold text-red-800 dark:text-red-300 leading-tight">
                              {loginDisplay.level.name}
                            </div>
                          </div>
                        </div>
                        <div className='text-sm text-red-600 dark:text-red-400 leading-relaxed'>
                          {loginDisplay.level.description}
                        </div>
                        <div className='text-xs text-red-500/70 dark:text-red-400/70'>
                          {loginCount === 0 ? '尚未登录' : `已登录 ${loginDisplay.displayCount} 次`}
                        </div>
                      </div>
                    );
                  })()}
                </div>
                <div className='p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800'>
                  <div className='text-2xl font-bold text-orange-800 dark:text-orange-300'>
                    {userStats.mostWatchedSource || '暂无'}
                  </div>
                  <div className='text-sm text-orange-600 dark:text-orange-400'>
                    常用来源
                  </div>
                </div>
                {/* 新集数更新 */}
                <div
                  className={`p-4 rounded-lg border transition-all ${
                    (watchingUpdates?.updatedCount || 0) > 0
                      ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                      : 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800'
                  }`}
                >
                  <div className={`text-2xl font-bold ${
                    (watchingUpdates?.updatedCount || 0) > 0
                      ? 'text-red-800 dark:text-red-300'
                      : 'text-gray-800 dark:text-gray-300'
                  }`}>
                    {watchingUpdates?.updatedCount || 0}
                  </div>
                  <div className={`text-sm ${
                    (watchingUpdates?.updatedCount || 0) > 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-gray-600 dark:text-gray-400'
                  }`}>
                    新集数更新
                  </div>
                  {(watchingUpdates?.updatedCount || 0) > 0 && (
                    <div className='text-xs text-red-500 dark:text-red-400 mt-1'>
                      有新集数发布！
                    </div>
                  )}
                </div>

                {/* 继续观看提醒 */}
                <div
                  className={`p-4 rounded-lg border transition-all ${
                    (watchingUpdates?.continueWatchingCount || 0) > 0
                      ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
                      : 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800'
                  }`}
                >
                  <div className={`text-2xl font-bold ${
                    (watchingUpdates?.continueWatchingCount || 0) > 0
                      ? 'text-blue-800 dark:text-blue-300'
                      : 'text-gray-800 dark:text-gray-300'
                  }`}>
                    {watchingUpdates?.continueWatchingCount || 0}
                  </div>
                  <div className={`text-sm ${
                    (watchingUpdates?.continueWatchingCount || 0) > 0
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-gray-600 dark:text-gray-400'
                  }`}>
                    继续观看
                  </div>
                  {(watchingUpdates?.continueWatchingCount || 0) > 0 && (
                    <div className='text-xs text-blue-500 dark:text-blue-400 mt-1'>
                      有剧集待续看！
                    </div>
                  )}
                </div>
              </div>

              {/* 即将上映卡片 */}
              {(upcomingInitialized || upcomingLoading) && (
                <div className="mb-8">
                  <div className="bg-linear-to-r from-purple-500 to-pink-500 rounded-lg p-6 text-white shadow-lg">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-bold flex items-center gap-2">
                          📅 即将上映
                        </h3>
                        <p className="text-purple-100 text-sm mt-1">
                          {upcomingLoading ? '正在获取最新内容...' : `未来两周将有 ${upcomingReleases.length} 部新内容上线`}
                        </p>
                      </div>
                      <button
                        onClick={() => router.push('/release-calendar')}
                        className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg text-sm transition-colors flex items-center gap-2"
                      >
                        <span>查看全部</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"/>
                        </svg>
                      </button>
                    </div>

                    {/* 横向滚动的发布项目 */}
                    <div className="flex space-x-4 overflow-x-auto pb-2 scrollbar-hide">
                      {upcomingLoading ? (
                        // Loading skeleton
                        Array.from({ length: 3 }).map((_, index) => (
                          <div key={`loading-${index}`} className="min-w-[140px] bg-white/10 backdrop-blur-sm rounded-lg p-3 border border-white/20 animate-pulse">
                            <div className="h-4 bg-white/20 rounded mb-2"></div>
                            <div className="h-3 bg-white/20 rounded mb-2 w-3/4"></div>
                            <div className="h-3 bg-white/20 rounded mb-2 w-1/2"></div>
                            <div className="h-3 bg-white/20 rounded w-2/3"></div>
                          </div>
                        ))
                      ) : (
                        <div className="flex flex-col gap-6">
                          {/* 电影部分 */}
                          {upcomingReleases.filter(item => item.type === 'movie').length > 0 && (
                            <div className="w-full">
                              <div className="text-sm font-medium text-purple-100 mb-3 flex items-center gap-2 border-b border-white/20 pb-2">
                                🎬 电影
                              </div>
                              <div className="flex space-x-3 overflow-x-auto pb-1 w-full">
                                {upcomingReleases.filter(item => item.type === 'movie').slice(0, 7).map(item => (
                                  <div key={item.id} className="min-w-[140px] bg-white/10 backdrop-blur-sm rounded-lg p-3 border border-white/20 shrink-0">
                                    <div className="text-sm font-medium mb-1 line-clamp-2" title={item.title}>
                                      {item.title}
                                    </div>
                                    <div className="text-xs text-purple-200 mb-1">
                                      {new Date(item.releaseDate).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                                    </div>
                                    <div className="text-xs text-purple-200 truncate">
                                      {item.region}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 电视剧部分 */}
                          {upcomingReleases.filter(item => item.type === 'tv').length > 0 && (
                            <div className="w-full">
                              <div className="text-sm font-medium text-purple-100 mb-3 flex items-center gap-2 border-b border-white/20 pb-2">
                                📺 电视剧
                              </div>
                              <div className="flex space-x-3 overflow-x-auto pb-1 w-full">
                                {upcomingReleases.filter(item => item.type === 'tv').slice(0, 7).map(item => (
                                  <div key={item.id} className="min-w-[140px] bg-white/10 backdrop-blur-sm rounded-lg p-3 border border-white/20 shrink-0">
                                    <div className="text-sm font-medium mb-1 line-clamp-2" title={item.title}>
                                      {item.title}
                                    </div>
                                    <div className="text-xs text-purple-200 mb-1">
                                      {new Date(item.releaseDate).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                                    </div>
                                    <div className="text-xs text-purple-200 truncate">
                                      {item.region}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 空状态提示 */}
                          {upcomingReleases.length === 0 && !upcomingLoading && upcomingInitialized && (
                            <div className="text-center py-6">
                              <div className="text-purple-100 text-sm mb-2">📅</div>
                              <div className="text-purple-100 text-sm">
                                暂无即将上映的内容
                              </div>
                              <div className="text-purple-200 text-xs mt-1">
                                数据获取可能失败，请尝试刷新
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 有新集数的剧集 */}
              {watchingUpdates && watchingUpdates.updatedSeries.filter(series => series.hasNewEpisode).length > 0 && (
                <div className="mb-8">
                  <div className="flex items-center gap-2 mb-4">
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                      有新集数
                    </h2>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                      <span className="text-sm text-red-500 font-medium">
                        {watchingUpdates.updatedSeries.filter(series => series.hasNewEpisode).length}部剧集有更新
                      </span>
                    </div>
                  </div>

                  {/* 移动端网格布局 */}
                  <div className="sm:hidden">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-8 pt-4 pb-6">
                      {watchingUpdates.updatedSeries
                        .filter(series => series.hasNewEpisode)
                        .map((series, index) => (
                          <div key={`new-${series.title}_${series.year}_${index}`} className="relative w-full group/card">
                            <div className="relative group-hover/card:z-5 transition-all duration-300 ease-in-out">
                              <VideoCard
                                title={series.title}
                                poster={series.cover || ''}
                                year={series.year}
                                from="playrecord"
                                progress={0}
                                currentEpisode={series.currentEpisode}
                                episodes={series.totalEpisodes}
                                source={series.sourceKey}
                                id={series.videoId}
                                onDelete={undefined}
                                remarks={series.remarks}
                              />
                              {/* 新集数提示光环效果 */}
                              <div className="absolute inset-0 rounded-lg ring-2 ring-red-400/50 animate-pulse pointer-events-none z-9 transition-transform duration-300 ease-in-out group-hover/card:scale-[1.05]"></div>
                            </div>
                            {/* 新集数徽章 - Netflix 统一风格 */}
                            <div className="absolute -top-2 -right-2 bg-red-600 text-white text-xs px-2 py-0.5 rounded-md shadow-lg animate-pulse z-10 font-bold">
                              +{series.newEpisodes}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* 桌面端网格布局 */}
                  <div className="hidden sm:block">
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-6 gap-y-10 pt-6 pb-8">
                      {watchingUpdates.updatedSeries
                        .filter(series => series.hasNewEpisode)
                        .map((series, index) => (
                          <div key={`new-${series.title}_${series.year}_${index}`} className="relative w-full group/card">
                            <div className="relative group-hover/card:z-5 transition-all duration-300 ease-in-out">
                              <VideoCard
                                title={series.title}
                                poster={series.cover || ''}
                                year={series.year}
                                from="playrecord"
                                progress={0}
                                currentEpisode={series.currentEpisode}
                                episodes={series.totalEpisodes}
                                source={series.sourceKey}
                                id={series.videoId}
                                onDelete={undefined}
                                remarks={series.remarks}
                              />
                              {/* 新集数提示光环效果 */}
                              <div className="absolute inset-0 rounded-lg ring-2 ring-red-400/50 animate-pulse pointer-events-none z-9 transition-transform duration-300 ease-in-out group-hover/card:scale-[1.05]"></div>
                            </div>
                            {/* 新集数徽章 - Netflix 统一风格 */}
                            <div className="absolute -top-2 -right-2 bg-red-600 text-white text-xs px-2 py-0.5 rounded-md shadow-lg animate-pulse z-10 font-bold">
                              +{series.newEpisodes}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 继续观看的剧集 */}
              {watchingUpdates && watchingUpdates.updatedSeries.filter(series => series.hasContinueWatching && !series.hasNewEpisode).length > 0 && (
                <div className="mb-8">
                  <div className="flex items-center gap-2 mb-4">
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                      继续观看
                    </h2>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                      <span className="text-sm text-blue-500 font-medium">
                        {watchingUpdates.updatedSeries.filter(series => series.hasContinueWatching && !series.hasNewEpisode).length}部剧集待续看
                      </span>
                    </div>
                  </div>

                  {/* 移动端网格布局 */}
                  <div className="sm:hidden">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-8 pt-4 pb-6">
                      {watchingUpdates.updatedSeries
                        .filter(series => series.hasContinueWatching && !series.hasNewEpisode)
                        .map((series, index) => (
                          <div key={`continue-${series.title}_${series.year}_${index}`} className="relative w-full group/card">
                            <div className="relative group-hover/card:z-5 transition-all duration-300 ease-in-out">
                              <VideoCard
                                title={series.title}
                                poster={series.cover || ''}
                                year={series.year}
                                from="playrecord"
                                progress={0}
                                currentEpisode={series.currentEpisode}
                                episodes={series.totalEpisodes}
                                source={series.sourceKey}
                                id={series.videoId}
                                onDelete={undefined}
                                remarks={series.remarks}
                              />
                              {/* 继续观看提示光环效果 */}
                              <div className="absolute inset-0 rounded-lg ring-2 ring-blue-400/50 animate-pulse pointer-events-none z-9 transition-transform duration-300 ease-in-out group-hover/card:scale-[1.05]"></div>
                            </div>
                            {/* 继续观看徽章 - Netflix 统一风格 */}
                            <div className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-md shadow-lg animate-pulse z-10 font-bold">
                              继续看
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* 桌面端网格布局 */}
                  <div className="hidden sm:block">
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-6 gap-y-10 pt-6 pb-8">
                      {watchingUpdates.updatedSeries
                        .filter(series => series.hasContinueWatching && !series.hasNewEpisode)
                        .map((series, index) => (
                          <div key={`continue-${series.title}_${series.year}_${index}`} className="relative w-full group/card">
                            <div className="relative group-hover/card:z-5 transition-all duration-300 ease-in-out">
                              <VideoCard
                                title={series.title}
                                poster={series.cover || ''}
                                year={series.year}
                                from="playrecord"
                                progress={0}
                                currentEpisode={series.currentEpisode}
                                episodes={series.totalEpisodes}
                                source={series.sourceKey}
                                id={series.videoId}
                                onDelete={undefined}
                                remarks={series.remarks}
                              />
                              {/* 继续观看提示光环效果 */}
                              <div className="absolute inset-0 rounded-lg ring-2 ring-blue-400/50 animate-pulse pointer-events-none z-9 transition-transform duration-300 ease-in-out group-hover/card:scale-[1.05]"></div>
                            </div>
                            {/* 继续观看徽章 - Netflix 统一风格 */}
                            <div className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-md shadow-lg animate-pulse z-10 font-bold">
                              继续看
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 最近播放记录 */}
              <div>
                <h3 className='text-xl font-semibold text-gray-900 dark:text-white mb-6'>
                  最近播放记录
                </h3>
                {userStats.recentRecords && userStats.recentRecords.length > 0 ? (
                  <div className='grid grid-cols-1 lg:grid-cols-2 gap-4'>
                    {userStats.recentRecords.map((record: PlayRecord) => (
                      <div
                        key={record.title + record.save_time}
                        className='flex items-center space-x-4 p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors'
                        onClick={() => handlePlayRecord(record)}
                      >
                        <div className='shrink-0 w-16 h-20 bg-gray-200 dark:bg-gray-700 rounded overflow-hidden'>
                          {record.cover ? (
                            <Image
                              src={record.cover}
                              alt={record.title}
                              width={64}
                              height={80}
                              className='w-full h-full object-cover'
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className='w-full h-full flex items-center justify-center text-gray-400 dark:text-gray-500'>
                              <svg
                                className='w-8 h-8'
                                fill='none'
                                stroke='currentColor'
                                viewBox='0 0 24 24'
                              >
                                <path
                                  strokeLinecap='round'
                                  strokeLinejoin='round'
                                  strokeWidth='2'
                                  d='M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m0 0V1a1 1 0 011-1h2a1 1 0 011 1v18a1 1 0 01-1 1H4a1 1 0 01-1-1V1a1 1 0 011-1h2a1 1 0 011 1v3'
                                />
                              </svg>
                            </div>
                          )}
                        </div>
                        <div className='flex-1 min-w-0'>
                          <h6 className='text-sm font-medium text-gray-900 dark:text-gray-100 truncate mb-1'>
                            {record.title}
                          </h6>
                          <p className='text-xs text-gray-500 dark:text-gray-400 mb-2'>
                            来源: {record.source_name} | 年份: {record.year}
                          </p>
                          <p className='text-xs text-gray-500 dark:text-gray-400 mb-2'>
                            第 {record.index} 集 / 共 {record.total_episodes} 集
                          </p>
                          <div className='mt-2'>
                            <div className='flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-1'>
                              <span>播放进度</span>
                              <span>
                                {formatTime(record.play_time)} / {formatTime(record.total_time)} (
                                {getProgressPercentage(record.play_time, record.total_time)}%)
                              </span>
                            </div>
                            <div className='w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5'>
                              <div
                                className='bg-blue-500 h-1.5 rounded-full transition-all duration-300'
                                style={{
                                  width: `${getProgressPercentage(
                                    record.play_time,
                                    record.total_time
                                  )}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                          <div className='text-xs text-gray-500 dark:text-gray-400 mt-2'>
                            {formatDateTime(record.save_time)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className='text-center py-12 text-gray-500 dark:text-gray-400'>
                    <svg
                      className='w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600'
                      fill='none'
                      stroke='currentColor'
                      viewBox='0 0 24 24'
                    >
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth='2'
                        d='M9.172 16.172a4 4 0 015.656 0M9 12h6m-6-4h6m2 5.291A7.962 7.962 0 0012 15c-2.239 0-4.236.18-6.101.532C4.294 15.661 4 16.28 4 16.917V19a2 2 0 002 2h12a2 2 0 002-2v-2.083c0-.636-.293-1.256-.899-1.385A7.962 7.962 0 0012 15z'
                      />
                    </svg>
                    <p>暂无播放记录</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        <button
          onClick={scrollToTop}
          className={`fixed bottom-20 md:bottom-6 right-6 z-500 w-12 h-12 bg-green-500/90 hover:bg-green-500 text-white rounded-full shadow-lg backdrop-blur-sm transition-all duration-300 ease-in-out flex items-center justify-center group ${showBackToTop
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-4 pointer-events-none'
            }`}
          aria-label='返回顶部'
        >
          <ChevronUp className='w-6 h-6 transition-transform group-hover:scale-110' />
        </button>

      </PageLayout>
    );
  }

  // 渲染普通用户个人统计页面
  if (!isAdmin && userStats) {
    return (
      <PageLayout activePath="/play-stats">
        <div className='max-w-6xl mx-auto px-4 py-8 pb-40 md:pb-safe-bottom'>
          {/* 页面标题和刷新按钮 */}
          <div className='flex justify-between items-start mb-8'>
            <div>
              <h1 className='text-3xl font-bold text-gray-900 dark:text-white'>
                个人统计
              </h1>
              <p className='text-gray-600 dark:text-gray-400 mt-2'>
                查看您的个人播放记录和统计数据
              </p>
            </div>
            <div className='mt-10'>
              <button
                onClick={handleRefreshClick}
                disabled={loading}
                className='px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm rounded-lg transition-colors flex items-center space-x-2'
              >
              <svg
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth='2'
                  d='M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15'
                />
              </svg>
              <span>{loading ? '刷新中...' : '刷新数据'}</span>
            </button>
            </div>
          </div>

          {/* 错误提示 */}
          {error && (
            <div className='mb-8 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800'>
              <div className='flex items-center space-x-3'>
                <div className='text-red-600 dark:text-red-400'>
                  <svg
                    className='w-5 h-5'
                    fill='none'
                    stroke='currentColor'
                    viewBox='0 0 24 24'
                  >
                    <path
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      strokeWidth='2'
                      d='M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
                    />
                  </svg>
                </div>
                <div>
                  <h4 className='text-sm font-medium text-red-800 dark:text-red-300'>
                    获取个人统计失败
                  </h4>
                  <p className='text-red-700 dark:text-red-400 text-sm mt-1'>
                    {error}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 个人统计概览 */}
          <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 mb-8'>
            <div className='p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800'>
              <div className='text-2xl font-bold text-blue-800 dark:text-blue-300'>
                {formatTime(userStats.totalWatchTime)}
              </div>
              <div className='text-sm text-blue-600 dark:text-blue-400'>
                总观看时长
              </div>
            </div>
            <div className='p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800'>
              <div className='text-2xl font-bold text-green-800 dark:text-green-300'>
                {userStats.registrationDays || 0}
              </div>
              <div className='text-sm text-green-600 dark:text-green-400'>
                注册天数
              </div>
            </div>
            <div className='p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800'>
              <div className='text-2xl font-bold text-orange-800 dark:text-orange-300'>
                {userStats.loginDays || 0}
              </div>
              <div className='text-sm text-orange-600 dark:text-orange-400'>
                登录天数
              </div>
            </div>
            <div className='p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800'>
              <div className='text-2xl font-bold text-purple-800 dark:text-purple-300'>
                {userStats.totalMovies || userStats.totalPlays || 0}
              </div>
              <div className='text-sm text-purple-600 dark:text-purple-400'>
                观看影片
              </div>
            </div>
            <div className='p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg border border-indigo-200 dark:border-indigo-800'>
              <div className='text-2xl font-bold text-indigo-800 dark:text-indigo-300'>
                {userStats.totalPlays}
              </div>
              <div className='text-sm text-indigo-600 dark:text-indigo-400'>
                总播放次数
              </div>
            </div>
            <div className='p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800'>
              <div className='text-2xl font-bold text-yellow-800 dark:text-yellow-300'>
                {formatTime(userStats.avgWatchTime)}
              </div>
              <div className='text-sm text-yellow-600 dark:text-yellow-400'>
                平均观看时长
              </div>
            </div>
            <div className='p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800'>
              {(() => {
                const loginCount = userStats.loginCount || 0;
                const loginDisplay = formatLoginDisplay(loginCount);

                return (
                  <div className="space-y-2">
                    <div className='flex items-center gap-2'>
                      <span className="text-2xl shrink-0">{loginDisplay.level.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="text-base font-bold text-red-800 dark:text-red-300 leading-tight">
                          {loginDisplay.level.name}
                        </div>
                      </div>
                    </div>
                    <div className='text-sm text-red-600 dark:text-red-400 leading-relaxed'>
                      {loginDisplay.level.description}
                    </div>
                    <div className='text-xs text-red-500/70 dark:text-red-400/70'>
                      {loginCount === 0 ? '尚未登录' : `已登录 ${loginDisplay.displayCount} 次`}
                    </div>
                  </div>
                );
              })()}
            </div>
            <div className='p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800'>
              <div className='text-2xl font-bold text-orange-800 dark:text-orange-300'>
                {userStats.mostWatchedSource || '暂无'}
              </div>
              <div className='text-sm text-orange-600 dark:text-orange-400'>
                常用来源
              </div>
            </div>
            {/* 新集数更新 */}
            <div
              className={`p-4 rounded-lg border transition-all ${
                (watchingUpdates?.updatedCount || 0) > 0
                  ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                  : 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800'
              }`}
            >
              <div className={`text-2xl font-bold ${
                (watchingUpdates?.updatedCount || 0) > 0
                  ? 'text-red-800 dark:text-red-300'
                  : 'text-gray-800 dark:text-gray-300'
              }`}>
                {watchingUpdates?.updatedCount || 0}
              </div>
              <div className={`text-sm ${
                (watchingUpdates?.updatedCount || 0) > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-gray-600 dark:text-gray-400'
              }`}>
                新集数更新
              </div>
              {(watchingUpdates?.updatedCount || 0) > 0 && (
                <div className='text-xs text-red-500 dark:text-red-400 mt-1'>
                  有新集数发布！
                </div>
              )}
            </div>

            {/* 继续观看提醒 */}
            <div
              className={`p-4 rounded-lg border transition-all ${
                (watchingUpdates?.continueWatchingCount || 0) > 0
                  ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
                  : 'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800'
              }`}
            >
              <div className={`text-2xl font-bold ${
                (watchingUpdates?.continueWatchingCount || 0) > 0
                  ? 'text-blue-800 dark:text-blue-300'
                  : 'text-gray-800 dark:text-gray-300'
              }`}>
                {watchingUpdates?.continueWatchingCount || 0}
              </div>
              <div className={`text-sm ${
                (watchingUpdates?.continueWatchingCount || 0) > 0
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-gray-600 dark:text-gray-400'
              }`}>
                继续观看
              </div>
              {(watchingUpdates?.continueWatchingCount || 0) > 0 && (
                <div className='text-xs text-blue-500 dark:text-blue-400 mt-1'>
                  有剧集待续看！
                </div>
              )}
            </div>
          </div>

          {/* 即将上映卡片 */}
          {(upcomingInitialized || upcomingLoading) && (
            <div className="mb-8">
              <div className="bg-linear-to-r from-purple-500 to-pink-500 rounded-lg p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      📅 即将上映
                    </h3>
                    <p className="text-purple-100 text-sm mt-1">
                      {upcomingLoading ? '正在获取最新内容...' : `未来两周将有 ${upcomingReleases.length} 部新内容上线`}
                    </p>
                  </div>
                  <button
                    onClick={() => router.push('/release-calendar')}
                    className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg text-sm transition-colors flex items-center gap-2"
                  >
                    <span>查看全部</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"/>
                    </svg>
                  </button>
                </div>

                {/* 垂直分组显示：电影一行，电视剧一行 */}
                <div>
                  {upcomingLoading ? (
                    // Loading skeleton
                    Array.from({ length: 3 }).map((_, index) => (
                      <div key={`loading-${index}`} className="min-w-[140px] bg-white/10 backdrop-blur-sm rounded-lg p-3 border border-white/20 animate-pulse">
                        <div className="h-4 bg-white/20 rounded mb-2"></div>
                        <div className="h-3 bg-white/20 rounded mb-2 w-1/2"></div>
                        <div className="h-3 bg-white/20 rounded w-2/3"></div>
                      </div>
                    ))
                  ) : (
                    <div className="flex flex-col gap-6">
                      {/* 电影部分 */}
                      {upcomingReleases.filter(item => item.type === 'movie').length > 0 && (
                        <div className="w-full">
                          <div className="text-sm font-medium text-purple-100 mb-3 flex items-center gap-2 border-b border-white/20 pb-2">
                            🎬 电影
                          </div>
                          <div className="flex space-x-3 overflow-x-auto pb-1 w-full">
                            {upcomingReleases.filter(item => item.type === 'movie').slice(0, 7).map(item => (
                              <div key={item.id} className="min-w-[140px] bg-white/10 backdrop-blur-sm rounded-lg p-3 border border-white/20 shrink-0">
                                <div className="text-sm font-medium mb-1 line-clamp-2" title={item.title}>
                                  {item.title}
                                </div>
                                <div className="text-xs text-purple-200 mb-1">
                                  {new Date(item.releaseDate).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                                </div>
                                <div className="text-xs text-purple-200 truncate">
                                  {item.region}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 电视剧部分 */}
                      {upcomingReleases.filter(item => item.type === 'tv').length > 0 && (
                        <div className="w-full">
                          <div className="text-sm font-medium text-purple-100 mb-3 flex items-center gap-2 border-b border-white/20 pb-2">
                            📺 电视剧
                          </div>
                          <div className="flex space-x-3 overflow-x-auto pb-1 w-full">
                            {upcomingReleases.filter(item => item.type === 'tv').slice(0, 7).map(item => (
                              <div key={item.id} className="min-w-[140px] bg-white/10 backdrop-blur-sm rounded-lg p-3 border border-white/20 shrink-0">
                                <div className="text-sm font-medium mb-1 line-clamp-2" title={item.title}>
                                  {item.title}
                                </div>
                                <div className="text-xs text-purple-200 mb-1">
                                  {new Date(item.releaseDate).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                                </div>
                                <div className="text-xs text-purple-200 truncate">
                                  {item.region}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 空状态提示 */}
                      {upcomingReleases.length === 0 && !upcomingLoading && upcomingInitialized && (
                        <div className="text-center py-6">
                          <div className="text-purple-100 text-sm mb-2">📅</div>
                          <div className="text-purple-100 text-sm">
                            暂无即将上映的内容
                          </div>
                          <div className="text-purple-200 text-xs mt-1">
                            数据获取可能失败，请尝试刷新
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 有新集数的剧集 */}
          {watchingUpdates && watchingUpdates.updatedSeries.filter(series => series.hasNewEpisode).length > 0 && (
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  有新集数
                </h2>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                  <span className="text-sm text-red-500 font-medium">
                    {watchingUpdates.updatedSeries.filter(series => series.hasNewEpisode).length}部剧集有更新
                  </span>
                </div>
              </div>

              {/* 移动端网格布局 */}
              <div className="sm:hidden">
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 pt-4 pb-6">
                  {watchingUpdates.updatedSeries
                    .filter(series => series.hasNewEpisode)
                    .map((series, index) => (
                      <div key={`new-${series.title}_${series.year}_${index}`} className="relative w-full group/card">
                        <div className="relative group-hover/card:z-5 transition-all duration-300 ease-in-out">
                          <VideoCard
                            title={series.title}
                            poster={series.cover || ''}
                            year={series.year}
                            from="playrecord"
                            progress={0}
                            currentEpisode={series.currentEpisode}
                            episodes={series.totalEpisodes}
                            source={series.sourceKey}
                            id={series.videoId}
                            onDelete={undefined}
                            remarks={series.remarks}
                          />
                          {/* 新集数提示光环效果 */}
                          <div className="absolute inset-0 rounded-lg ring-2 ring-red-400/50 animate-pulse pointer-events-none z-9 transition-transform duration-300 ease-in-out group-hover/card:scale-[1.05]"></div>
                        </div>
                        {/* 新集数徽章 - Netflix 统一风格 */}
                        <div className="absolute -top-2 -right-2 bg-red-600 text-white text-xs px-2 py-0.5 rounded-md shadow-lg animate-pulse z-10 font-bold">
                          +{series.newEpisodes}
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* 桌面端网格布局 */}
              <div className="hidden sm:block">
                <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-6 gap-y-10 pt-6 pb-8">
                  {watchingUpdates.updatedSeries
                    .filter(series => series.hasNewEpisode)
                    .map((series, index) => (
                      <div key={`new-${series.title}_${series.year}_${index}`} className="relative w-full group/card">
                        <div className="relative group-hover/card:z-5 transition-all duration-300 ease-in-out">
                          <VideoCard
                            title={series.title}
                            poster={series.cover || ''}
                            year={series.year}
                            from="playrecord"
                            progress={0}
                            currentEpisode={series.currentEpisode}
                            episodes={series.totalEpisodes}
                            source={series.sourceKey}
                            id={series.videoId}
                            onDelete={undefined}
                            remarks={series.remarks}
                          />
                          {/* 新集数提示光环效果 */}
                          <div className="absolute inset-0 rounded-lg ring-2 ring-red-400/50 animate-pulse pointer-events-none z-9 transition-transform duration-300 ease-in-out group-hover/card:scale-[1.05]"></div>
                        </div>
                        {/* 新集数徽章 - Netflix 统一风格 */}
                        <div className="absolute -top-2 -right-2 bg-red-600 text-white text-xs px-2 py-0.5 rounded-md shadow-lg animate-pulse z-10 font-bold">
                          +{series.newEpisodes}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* 继续观看的剧集 */}
          {watchingUpdates && watchingUpdates.updatedSeries.filter(series => series.hasContinueWatching && !series.hasNewEpisode).length > 0 && (
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  继续观看
                </h2>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                  <span className="text-sm text-blue-500 font-medium">
                    {watchingUpdates.updatedSeries.filter(series => series.hasContinueWatching && !series.hasNewEpisode).length}部剧集待续看
                  </span>
                </div>
              </div>

              {/* 移动端网格布局 */}
              <div className="sm:hidden">
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 pt-4 pb-6">
                  {watchingUpdates.updatedSeries
                    .filter(series => series.hasContinueWatching && !series.hasNewEpisode)
                    .map((series, index) => (
                      <div key={`continue-${series.title}_${series.year}_${index}`} className="relative w-full group/card">
                        <div className="relative group-hover/card:z-5 transition-all duration-300 ease-in-out">
                          <VideoCard
                            title={series.title}
                            poster={series.cover || ''}
                            year={series.year}
                            from="playrecord"
                            progress={0}
                            currentEpisode={series.currentEpisode}
                            episodes={series.totalEpisodes}
                            source={series.sourceKey}
                            id={series.videoId}
                            onDelete={undefined}
                            remarks={series.remarks}
                          />
                          {/* 继续观看提示光环效果 */}
                          <div className="absolute inset-0 rounded-lg ring-2 ring-blue-400/50 animate-pulse pointer-events-none z-9 transition-transform duration-300 ease-in-out group-hover/card:scale-[1.05]"></div>
                        </div>
                        {/* 继续观看徽章 - Netflix 统一风格 */}
                        <div className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-md shadow-lg animate-pulse z-10 font-bold">
                          继续看
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* 桌面端网格布局 */}
              <div className="hidden sm:block">
                <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-6 gap-y-10 pt-6 pb-8">
                  {watchingUpdates.updatedSeries
                    .filter(series => series.hasContinueWatching && !series.hasNewEpisode)
                    .map((series, index) => (
                      <div key={`continue-${series.title}_${series.year}_${index}`} className="relative w-full group/card">
                        <div className="relative group-hover/card:z-5 transition-all duration-300 ease-in-out">
                          <VideoCard
                            title={series.title}
                            poster={series.cover || ''}
                            year={series.year}
                            from="playrecord"
                            progress={0}
                            currentEpisode={series.currentEpisode}
                            episodes={series.totalEpisodes}
                            source={series.sourceKey}
                            id={series.videoId}
                            onDelete={undefined}
                            remarks={series.remarks}
                          />
                          {/* 继续观看提示光环效果 */}
                          <div className="absolute inset-0 rounded-lg ring-2 ring-blue-400/50 animate-pulse pointer-events-none z-9 transition-transform duration-300 ease-in-out group-hover/card:scale-[1.05]"></div>
                        </div>
                        {/* 继续观看徽章 - Netflix 统一风格 */}
                        <div className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-md shadow-lg animate-pulse z-10 font-bold">
                          继续看
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* 历史观看记录 */}
          <div>
            <h3 className='text-xl font-semibold text-gray-900 dark:text-white mb-6'>
              {watchingUpdates && (watchingUpdates.updatedCount > 0 || watchingUpdates.continueWatchingCount > 0) ? '历史观看' : '观看记录'}
            </h3>
            {userStats.recentRecords && userStats.recentRecords.length > 0 ? (
              <div className='grid grid-cols-1 lg:grid-cols-2 gap-4'>
                {userStats.recentRecords.map((record: PlayRecord) => (
                  <div
                    key={record.title + record.save_time}
                    className='flex items-center space-x-4 p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors'
                    onClick={() => handlePlayRecord(record)}
                  >
                    <div className='shrink-0 w-16 h-20 bg-gray-200 dark:bg-gray-700 rounded overflow-hidden'>
                      {record.cover ? (
                        <Image
                          src={record.cover}
                          alt={record.title}
                          width={64}
                          height={80}
                          className='w-full h-full object-cover'
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className='w-full h-full flex items-center justify-center text-gray-400 dark:text-gray-500'>
                          <svg
                            className='w-8 h-8'
                            fill='none'
                            stroke='currentColor'
                            viewBox='0 0 24 24'
                          >
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              strokeWidth='2'
                              d='M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m0 0V1a1 1 0 011-1h2a1 1 0 011 1v18a1 1 0 01-1 1H4a1 1 0 01-1-1V1a1 1 0 011-1h2a1 1 0 011 1v3'
                            />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className='flex-1 min-w-0'>
                      <h6 className='text-sm font-medium text-gray-900 dark:text-gray-100 truncate mb-1'>
                        {record.title}
                      </h6>
                      <p className='text-xs text-gray-500 dark:text-gray-400 mb-2'>
                        来源: {record.source_name} | 年份: {record.year}
                      </p>
                      <p className='text-xs text-gray-500 dark:text-gray-400 mb-2'>
                        第 {record.index} 集 / 共 {record.total_episodes} 集
                      </p>
                      <div className='mt-2'>
                        <div className='flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-1'>
                          <span>播放进度</span>
                          <span>
                            {formatTime(record.play_time)} / {formatTime(record.total_time)} (
                            {getProgressPercentage(record.play_time, record.total_time)}%)
                          </span>
                        </div>
                        <div className='w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5'>
                          <div
                            className='bg-blue-500 h-1.5 rounded-full transition-all duration-300'
                            style={{
                              width: `${getProgressPercentage(
                                record.play_time,
                                record.total_time
                              )}%`,
                            }}
                          ></div>
                        </div>
                      </div>
                      <div className='text-xs text-gray-500 dark:text-gray-400 mt-2'>
                        {formatDateTime(record.save_time)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className='text-center py-12 text-gray-500 dark:text-gray-400'>
                <svg
                  className='w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth='2'
                    d='M9.172 16.172a4 4 0 015.656 0M9 12h6m-6-4h6m2 5.291A7.962 7.962 0 0012 15c-2.239 0-4.236.18-6.101.532C4.294 15.661 4 16.28 4 16.917V19a2 2 0 002 2h12a2 2 0 002-2v-2.083c0-.636-.293-1.256-.899-1.385A7.962 7.962 0 0012 15z'
                  />
                </svg>
                <p>暂无播放记录</p>
              </div>
            )}
          </div>
        </div>

        {/* 返回顶部悬浮按钮 */}
        <button
          onClick={scrollToTop}
          className={`fixed bottom-20 md:bottom-6 right-6 z-500 w-12 h-12 bg-green-500/90 hover:bg-green-500 text-white rounded-full shadow-lg backdrop-blur-sm transition-all duration-300 ease-in-out flex items-center justify-center group ${showBackToTop
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-4 pointer-events-none'
            }`}
          aria-label='返回顶部'
        >
          <ChevronUp className='w-6 h-6 transition-transform group-hover:scale-110' />
        </button>

      </PageLayout>
    );
  }

  // 加载中或错误状态
  return (
    <PageLayout activePath="/play-stats">
      <div className='max-w-6xl mx-auto px-4 py-8 pb-40 md:pb-safe-bottom'>
        <div className='text-center py-12'>
          {error ? (
            <div className='text-red-600 dark:text-red-400'>{error}</div>
          ) : (
            <div className='text-gray-600 dark:text-gray-400'>
              {isAdmin ? '加载播放统计中...' : '加载个人统计中...'}
            </div>
          )}
        </div>
      </div>

      {/* 返回顶部悬浮按钮 */}
      <button
        onClick={scrollToTop}
        className={`fixed bottom-20 md:bottom-6 right-6 z-500 w-12 h-12 bg-green-500/90 hover:bg-green-500 text-white rounded-full shadow-lg backdrop-blur-sm transition-all duration-300 ease-in-out flex items-center justify-center group ${showBackToTop
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-4 pointer-events-none'
          }`}
        aria-label='返回顶部'
      >
        <ChevronUp className='w-6 h-6 transition-transform group-hover:scale-110' />
      </button>
    </PageLayout>
  );
};

export default PlayStatsPage;