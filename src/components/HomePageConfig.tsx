'use client';

import { CheckCircle, Layout } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AdminConfig } from '@/lib/admin.types';

interface HomePageConfigProps {
  config: AdminConfig | null;
  refreshConfig: () => Promise<void>;
}

const HomePageConfig = ({ config, refreshConfig }: HomePageConfigProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [homePageSettings, setHomePageSettings] = useState({
    showHeroBanner: true,
    showContinueWatching: true,
    showUpcomingReleases: true,
    showHotMovies: true,
    showHotTvShows: true,
    showNewAnime: true,
    showHotVariety: true,
    showHotShortDramas: true,
  });

  useEffect(() => {
    if (config?.HomePageConfig) {
      setHomePageSettings({
        showHeroBanner: config.HomePageConfig.showHeroBanner ?? true,
        showContinueWatching: config.HomePageConfig.showContinueWatching ?? true,
        showUpcomingReleases: config.HomePageConfig.showUpcomingReleases ?? true,
        showHotMovies: config.HomePageConfig.showHotMovies ?? true,
        showHotTvShows: config.HomePageConfig.showHotTvShows ?? true,
        showNewAnime: config.HomePageConfig.showNewAnime ?? true,
        showHotVariety: config.HomePageConfig.showHotVariety ?? true,
        showHotShortDramas: config.HomePageConfig.showHotShortDramas ?? true,
      });
    }
  }, [config]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/homepage-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(homePageSettings)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '保存失败');
      }

      showMessage('success', '首页模块配置保存成功');
      await refreshConfig();
    } catch (err) {
      showMessage('error', err instanceof Error ? err.message : '保存失败');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setHomePageSettings({
      showHeroBanner: true,
      showContinueWatching: true,
      showUpcomingReleases: true,
      showHotMovies: true,
      showHotTvShows: true,
      showNewAnime: true,
      showHotVariety: true,
      showHotShortDramas: true,
    });
  };

  const ToggleSwitch = ({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) => (
    <div className='flex items-center justify-between px-4 py-3.5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors'>
      <span className='text-sm font-medium text-gray-800 dark:text-white/85'>{label}</span>
      <button
        type='button'
        role='switch'
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className='space-y-5'>
      {message && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs border ${
          message.type === 'success'
            ? 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20'
            : 'bg-rose-500/10 text-rose-500 dark:text-rose-400 border-rose-500/20'
        }`}>
          {message.type === 'success' ? (
            <CheckCircle className="h-4 w-4 shrink-0" />
          ) : null}
          <span>{message.text}</span>
        </div>
      )}

      <div>
        <div className='mb-4'>
          <h3 className='text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2'>
            <Layout className='h-4 w-4 text-sky-400' />
            首页模块显示设置
          </h3>
          <p className='text-xs text-gray-500 dark:text-white/45 mt-1'>
            控制首页各个模块的显示与隐藏，关闭的模块将不会在首页显示
          </p>
        </div>

        <div className='rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.05] dark:divide-white/[0.06] overflow-hidden'>
          <ToggleSwitch
            checked={homePageSettings.showHeroBanner}
            onChange={(checked) => setHomePageSettings(prev => ({ ...prev, showHeroBanner: checked }))}
            label='Hero Banner 轮播'
          />
          <ToggleSwitch
            checked={homePageSettings.showContinueWatching}
            onChange={(checked) => setHomePageSettings(prev => ({ ...prev, showContinueWatching: checked }))}
            label='继续观看'
          />
          <ToggleSwitch
            checked={homePageSettings.showUpcomingReleases}
            onChange={(checked) => setHomePageSettings(prev => ({ ...prev, showUpcomingReleases: checked }))}
            label='即将上映'
          />
          <ToggleSwitch
            checked={homePageSettings.showHotMovies}
            onChange={(checked) => setHomePageSettings(prev => ({ ...prev, showHotMovies: checked }))}
            label='热门电影'
          />
          <ToggleSwitch
            checked={homePageSettings.showHotTvShows}
            onChange={(checked) => setHomePageSettings(prev => ({ ...prev, showHotTvShows: checked }))}
            label='热门剧集'
          />
          <ToggleSwitch
            checked={homePageSettings.showNewAnime}
            onChange={(checked) => setHomePageSettings(prev => ({ ...prev, showNewAnime: checked }))}
            label='新番放送'
          />
          <ToggleSwitch
            checked={homePageSettings.showHotVariety}
            onChange={(checked) => setHomePageSettings(prev => ({ ...prev, showHotVariety: checked }))}
            label='热门综艺'
          />
          <ToggleSwitch
            checked={homePageSettings.showHotShortDramas}
            onChange={(checked) => setHomePageSettings(prev => ({ ...prev, showHotShortDramas: checked }))}
            label='热门短剧'
          />
        </div>

        <div className='mt-5 flex items-center justify-end gap-2.5'>
          <button
            type='button'
            onClick={handleReset}
            className='px-4 py-2 text-xs font-medium text-gray-700 dark:text-white/80 bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-black/[0.06] dark:border-white/[0.1] rounded-full transition-colors'
          >
            恢复默认
          </button>
          <button
            type='button'
            onClick={handleSave}
            disabled={isLoading}
            className='px-5 py-2 text-xs font-semibold text-white bg-gray-900 hover:bg-gray-800 dark:text-gray-950 dark:bg-white dark:hover:bg-white/90 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
          >
            {isLoading ? '保存中...' : '保存配置'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default HomePageConfig;
