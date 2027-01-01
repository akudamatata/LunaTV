/* eslint-disable @typescript-eslint/no-explicit-any */

'use client';

import {
  Check,
  ChevronDown,
  ExternalLink,
  Gauge,
  Globe,
  Info,
  Play,
  Rocket,
  Search,
  X,
  Zap,
} from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';


interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

function readLS<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  const v = localStorage.getItem(key);
  if (v === null) return fallback;
  try { return JSON.parse(v) as T; } catch { return v as unknown as T; }
}

const doubanDataSourceOptions = [
  { value: 'direct', label: '直连（服务器直接请求豆瓣）' },
  { value: 'cors-proxy-zwei', label: 'Cors Proxy By Zwei' },
  { value: 'cmliussss-cdn-tencent', label: '豆瓣 CDN By CMLiussss（腾讯云）' },
  { value: 'cmliussss-cdn-ali', label: '豆瓣 CDN By CMLiussss（阿里云）' },
  { value: 'cmliussss-unified', label: '豆瓣 CDN By CMLiussss（统一域名）' },
  { value: 'custom', label: '自定义代理' },
];

const bangumiApiTypeOptions = [
  { value: 'server', label: '服务端转发（默认，访问官方 api.bgm.tv）' },
  { value: 'cmliussss', label: 'Bangumi 反代 By CMLiussss（解决服务器被墙）' },
  { value: 'corsapi', label: 'Cloudflare Worker 代理 By Smone' },
  { value: 'sakura', label: '桜色镜像站（bangumi.lol，第三方镜像）' },
  { value: 'custom', label: '自定义反代地址' },
];

const bangumiImageProxyTypeOptions = [
  { value: 'server', label: '服务器代理（默认，由服务器代理请求）' },
  { value: 'cmliussss', label: 'Bangumi 图片 CDN By CMLiussss' },
  { value: 'corsapi', label: 'Cloudflare Worker 代理 By Smone' },
  { value: 'sakura', label: '桜色镜像站（bangumi.lol，第三方镜像）' },
  { value: 'direct', label: '直连（浏览器直接请求 lain.bgm.tv）' },
  { value: 'custom', label: '自定义代理' },
];

const doubanImageProxyTypeOptions = [
  { value: 'direct', label: '直连（浏览器直接请求豆瓣）' },
  { value: 'server', label: '服务器代理（由服务器代理请求豆瓣）' },
  { value: 'img3', label: '豆瓣官方精品 CDN（阿里云）' },
  { value: 'cmliussss-cdn-tencent', label: '豆瓣 CDN By CMLiussss（腾讯云）' },
  { value: 'cmliussss-cdn-ali', label: '豆瓣 CDN By CMLiussss（阿里云）' },
  { value: 'baidu', label: '百度图片代理（境内CDN，Chrome可能触发下载）' },
  { value: 'custom', label: '自定义代理' },
];

const bufferModeOptions = [
  { value: 'standard' as const, label: '默认模式', description: '标准缓冲设置，适合网络稳定的环境', Icon: Gauge },
  { value: 'enhanced' as const, label: '增强模式', description: '1.5 倍缓冲，适合偶尔卡顿的网络环境', Icon: Zap },
  { value: 'max' as const, label: '强力模式', description: '3 倍大缓冲，起播稍慢但播放更流畅', Icon: Rocket },
];

function getThanksInfo(dataSource: string) {
  switch (dataSource) {
    case 'cors-proxy-zwei':
      return { text: 'Thanks to @Zwei', url: 'https://github.com/bestzwei' };
    case 'cmliussss-cdn-tencent':
    case 'cmliussss-cdn-ali':
    case 'cmliussss-unified':
      return { text: 'Thanks to @CMLiussss', url: 'https://github.com/cmliu' };
    default:
      return null;
  }
}

const Toggle = memo(({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) => (
  <label className='flex items-center cursor-pointer'>
    <div className='relative'>
      <input type='checkbox' className='sr-only peer' checked={checked} onChange={e => onChange(e.target.checked)} />
      <div className='w-10 h-6 bg-black/15 rounded-full peer-checked:bg-sky-500 transition-colors dark:bg-white/15'></div>
      <div className='absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform peer-checked:translate-x-4 shadow-sm'></div>
    </div>
  </label>
));
Toggle.displayName = 'Toggle';

export const SettingsPanel = memo(({ isOpen, onClose }: SettingsPanelProps) => {
  // ── Settings state (localStorage-backed) ──────────────────────────────────
  const [activeTab, setActiveTab] = useState<'proxy' | 'search' | 'playback'>('proxy');
  const [defaultAggregateSearch, setDefaultAggregateSearch] = useState(true);
  const [doubanProxyUrl, setDoubanProxyUrl] = useState('');
  const [enableOptimization, setEnableOptimization] = useState(false);
  const [fluidSearch, setFluidSearch] = useState(true);
  const [liveDirectConnect, setLiveDirectConnect] = useState(false);
  const [playerBufferMode, setPlayerBufferMode] = useState<'standard' | 'enhanced' | 'max'>('standard');
  const [doubanDataSource, setDoubanDataSource] = useState('direct');
  const [doubanImageProxyType, setDoubanImageProxyType] = useState('direct');
  const [doubanImageProxyUrl, setDoubanImageProxyUrl] = useState('');
  const [continueWatchingMinProgress, setContinueWatchingMinProgress] = useState(5);
  const [continueWatchingMaxProgress, setContinueWatchingMaxProgress] = useState(100);
  const [enableContinueWatchingFilter, setEnableContinueWatchingFilter] = useState(false);
  const [enableAutoSkip, setEnableAutoSkip] = useState(false);
  const [enableAutoNextEpisode, setEnableAutoNextEpisode] = useState(false);
  const [requireClearConfirmation, setRequireClearConfirmation] = useState(false);
  const [exactSearch, setExactSearch] = useState(true);
  const [isDoubanDropdownOpen, setIsDoubanDropdownOpen] = useState(false);
  const [isDoubanImageProxyDropdownOpen, setIsDoubanImageProxyDropdownOpen] = useState(false);
  const [isBangumiApiDropdownOpen, setIsBangumiApiDropdownOpen] = useState(false);
  const [isBangumiImageProxyDropdownOpen, setIsBangumiImageProxyDropdownOpen] = useState(false);
  const [bangumiApiType, setBangumiApiType] = useState('cmliussss');
  const [bangumiApiProxy, setBangumiApiProxy] = useState('');
  const [bangumiImageProxyType, setBangumiImageProxyType] = useState('cmliussss');
  const [bangumiImageProxyUrl, setBangumiImageProxyUrl] = useState('');

  // ── Load settings from localStorage on mount ──────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const RC = (window as any).RUNTIME_CONFIG || {};

    setDefaultAggregateSearch(readLS('defaultAggregateSearch', true));
    setEnableOptimization(readLS('enableOptimization', false));
    setFluidSearch(readLS('fluidSearch', RC.FLUID_SEARCH !== false));
    setLiveDirectConnect(readLS('liveDirectConnect', false));
    setDoubanProxyUrl(readLS('doubanProxyUrl', RC.DOUBAN_PROXY || ''));
    setDoubanDataSource(localStorage.getItem('doubanDataSource') ?? RC.DOUBAN_PROXY_TYPE ?? 'direct');
    setDoubanImageProxyType(localStorage.getItem('doubanImageProxyType') ?? RC.DOUBAN_IMAGE_PROXY_TYPE ?? 'server');
    setDoubanImageProxyUrl(readLS('doubanImageProxyUrl', RC.DOUBAN_IMAGE_PROXY || ''));
    setBangumiApiType(localStorage.getItem('bangumiApiType') ?? 'cmliussss');
    setBangumiApiProxy(readLS('bangumiApiProxy', ''));
    setBangumiImageProxyType(localStorage.getItem('bangumiImageProxyType') ?? RC.BANGUMI_IMAGE_PROXY_TYPE ?? 'cmliussss');
    setBangumiImageProxyUrl(readLS('bangumiImageProxyUrl', RC.BANGUMI_IMAGE_PROXY || ''));
    setContinueWatchingMinProgress(readLS('continueWatchingMinProgress', 5));
    setContinueWatchingMaxProgress(readLS('continueWatchingMaxProgress', 100));
    setEnableContinueWatchingFilter(readLS('enableContinueWatchingFilter', false));
    setEnableAutoSkip(readLS('enableAutoSkip', false));
    setEnableAutoNextEpisode(readLS('enableAutoNextEpisode', false));
    setRequireClearConfirmation(readLS('requireClearConfirmation', false));
    const es = localStorage.getItem('exactSearch');
    if (es !== null) setExactSearch(es === 'true');
    setPlayerBufferMode(readLS('playerBufferMode', 'standard'));
  }, []);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const set = <T,>(setter: (v: T) => void, key: string, stringify = true) =>
    (v: T) => {
      setter(v);
      localStorage.setItem(key, stringify ? JSON.stringify(v) : String(v));
    };

  const handleAggregateToggle = set(setDefaultAggregateSearch, 'defaultAggregateSearch');
  const handleOptimizationToggle = set(setEnableOptimization, 'enableOptimization');
  const handleFluidSearchToggle = set(setFluidSearch, 'fluidSearch');
  const handleLiveDirectConnectToggle = set(setLiveDirectConnect, 'liveDirectConnect');
  const handleRequireClearConfirmationToggle = set(setRequireClearConfirmation, 'requireClearConfirmation');
  const handleExactSearchToggle = (v: boolean) => { setExactSearch(v); localStorage.setItem('exactSearch', String(v)); };
  const handleDoubanProxyUrlChange = (v: string) => { setDoubanProxyUrl(v); localStorage.setItem('doubanProxyUrl', v); };
  const handleDoubanDataSourceChange = (v: string) => { setDoubanDataSource(v); localStorage.setItem('doubanDataSource', v); };
  const handleDoubanImageProxyTypeChange = (v: string) => { setDoubanImageProxyType(v); localStorage.setItem('doubanImageProxyType', v); };
  const handleDoubanImageProxyUrlChange = (v: string) => { setDoubanImageProxyUrl(v); localStorage.setItem('doubanImageProxyUrl', v); };
  const handleBangumiApiTypeChange = (v: string) => { setBangumiApiType(v); localStorage.setItem('bangumiApiType', v); };
  const handleBangumiApiProxyChange = (v: string) => { setBangumiApiProxy(v); localStorage.setItem('bangumiApiProxy', v); };
  const handleBangumiImageProxyTypeChange = (v: string) => { setBangumiImageProxyType(v); localStorage.setItem('bangumiImageProxyType', v); };
  const handleBangumiImageProxyUrlChange = (v: string) => { setBangumiImageProxyUrl(v); localStorage.setItem('bangumiImageProxyUrl', v); };
  const handleBufferModeChange = (v: 'standard' | 'enhanced' | 'max') => { setPlayerBufferMode(v); localStorage.setItem('playerBufferMode', v); };
  const handleContinueWatchingMinProgressChange = (v: number) => { setContinueWatchingMinProgress(v); localStorage.setItem('continueWatchingMinProgress', v.toString()); };
  const handleContinueWatchingMaxProgressChange = (v: number) => { setContinueWatchingMaxProgress(v); localStorage.setItem('continueWatchingMaxProgress', v.toString()); };
  const handleEnableContinueWatchingFilterToggle = set(setEnableContinueWatchingFilter, 'enableContinueWatchingFilter');

  const handleEnableAutoSkipToggle = (v: boolean) => {
    setEnableAutoSkip(v);
    localStorage.setItem('enableAutoSkip', JSON.stringify(v));
    window.dispatchEvent(new Event('localStorageChanged'));
  };

  const handleEnableAutoNextEpisodeToggle = (v: boolean) => {
    setEnableAutoNextEpisode(v);
    localStorage.setItem('enableAutoNextEpisode', JSON.stringify(v));
    window.dispatchEvent(new Event('localStorageChanged'));
  };

  const handleResetSettings = () => {
    const RC = (window as any).RUNTIME_CONFIG || {};
    const defaultDoubanProxyType = RC.DOUBAN_PROXY_TYPE || 'direct';
    const defaultDoubanProxy = RC.DOUBAN_PROXY || '';
    const defaultDoubanImageProxyType = RC.DOUBAN_IMAGE_PROXY_TYPE || 'server';
    const defaultDoubanImageProxyUrl = RC.DOUBAN_IMAGE_PROXY || '';
    const defaultFluidSearch = RC.FLUID_SEARCH !== false;

    setDefaultAggregateSearch(true);
    setEnableOptimization(false);
    setFluidSearch(defaultFluidSearch);
    setLiveDirectConnect(false);
    setDoubanProxyUrl(defaultDoubanProxy);
    setDoubanDataSource(defaultDoubanProxyType);
    setDoubanImageProxyType(defaultDoubanImageProxyType);
    setDoubanImageProxyUrl(defaultDoubanImageProxyUrl);
    setBangumiApiType(RC.BANGUMI_API_TYPE || 'cmliussss');
    setBangumiApiProxy(RC.BANGUMI_API_PROXY || '');
    setBangumiImageProxyType(RC.BANGUMI_IMAGE_PROXY_TYPE || 'cmliussss');
    setBangumiImageProxyUrl(RC.BANGUMI_IMAGE_PROXY || '');
    setContinueWatchingMinProgress(5);
    setContinueWatchingMaxProgress(100);
    setEnableContinueWatchingFilter(false);
    setEnableAutoSkip(false);
    setEnableAutoNextEpisode(false);
    setPlayerBufferMode('standard');

    localStorage.setItem('defaultAggregateSearch', JSON.stringify(true));
    localStorage.setItem('enableOptimization', JSON.stringify(false));
    localStorage.setItem('fluidSearch', JSON.stringify(defaultFluidSearch));
    localStorage.setItem('liveDirectConnect', JSON.stringify(false));
    localStorage.setItem('doubanProxyUrl', defaultDoubanProxy);
    localStorage.setItem('doubanDataSource', defaultDoubanProxyType);
    localStorage.setItem('doubanImageProxyType', defaultDoubanImageProxyType);
    localStorage.setItem('doubanImageProxyUrl', defaultDoubanImageProxyUrl);
    localStorage.setItem('bangumiApiType', RC.BANGUMI_API_TYPE || 'cmliussss');
    localStorage.setItem('bangumiApiProxy', RC.BANGUMI_API_PROXY || '');
    localStorage.setItem('bangumiImageProxyType', RC.BANGUMI_IMAGE_PROXY_TYPE || 'cmliussss');
    localStorage.setItem('bangumiImageProxyUrl', RC.BANGUMI_IMAGE_PROXY || '');
    localStorage.setItem('continueWatchingMinProgress', '5');
    localStorage.setItem('continueWatchingMaxProgress', '100');
    localStorage.setItem('enableContinueWatchingFilter', JSON.stringify(false));
    localStorage.setItem('enableAutoSkip', JSON.stringify(false));
    localStorage.setItem('enableAutoNextEpisode', JSON.stringify(false));
    window.dispatchEvent(new Event('localStorageChanged'));
    localStorage.setItem('requireClearConfirmation', JSON.stringify(false));
    localStorage.setItem('playerBufferMode', 'standard');
  };

  if (!isOpen) return null;

  const panel = (
    <>
      {/* 背景遮罩 */}
      <div
        className='fixed inset-0 bg-black/50 backdrop-blur-sm z-1000'
        onClick={onClose}
        onTouchMove={e => e.preventDefault()}
        onWheel={e => e.preventDefault()}
        style={{ touchAction: 'none' }}
      />

      {/* 设置面板（macOS System Settings 双栏弹窗，一屏完整展示无滚动条） */}
      <div className='fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-3xl h-[min(650px,90vh)] bg-white/97 dark:bg-[#131418]/96 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-2xl z-1001 flex flex-col overflow-hidden'>
        {/* 顶部标题栏 */}
        <div className='flex items-center justify-between px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.07] shrink-0'>
          <div className='flex items-center gap-3'>
            <h3 className='text-base font-semibold tracking-tight text-gray-900 dark:text-white'>本地设置</h3>
            <button
              onClick={handleResetSettings}
              className='px-2.5 py-1 text-xs font-medium text-gray-500 dark:text-white/50 hover:text-gray-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] rounded-full transition-colors'
              title='重置为默认设置'
            >
              恢复默认
            </button>
          </div>
          <button
            onClick={onClose}
            className='w-7 h-7 rounded-full flex items-center justify-center text-gray-500 dark:text-white/55 hover:bg-black/[0.06] dark:hover:bg-white/10 transition-colors'
            aria-label='Close'
          >
            <X className='w-4 h-4' />
          </button>
        </div>

        {/* 双栏主体：左分类导航 + 右分组卡片 */}
        <div className='flex-1 flex flex-col sm:flex-row min-h-0'>
          {/* 左侧导航栏 */}
          <nav className='sm:w-44 shrink-0 border-b sm:border-b-0 sm:border-r border-black/[0.06] dark:border-white/[0.07] p-2.5 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-x-visible bg-black/[0.015] dark:bg-white/[0.015]'>
            {[
              { id: 'proxy' as const, label: '代理与数据源', Icon: Globe },
              { id: 'search' as const, label: '搜索与优选', Icon: Search },
              { id: 'playback' as const, label: '播放与跳过', Icon: Play },
            ].map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type='button'
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-black/[0.07] dark:bg-white/[0.11] text-gray-900 dark:text-white'
                      : 'text-gray-500 dark:text-white/55 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-500 dark:text-sky-400' : 'opacity-70'}`} strokeWidth={1.75} />
                  <span>{label}</span>
                </button>
              );
            })}
            <div className='hidden sm:block mt-auto px-3 pt-4 text-[11px] text-gray-400 dark:text-white/35 leading-relaxed'>
              所有设置仅保存在当前浏览器本地。
            </div>
          </nav>

          {/* 右侧内容区 */}
          <div
            className='flex-1 p-4 sm:p-5 overflow-y-auto'
            data-panel-content
            style={{ touchAction: 'pan-y', overscrollBehavior: 'contain' }}
          >
            {activeTab === 'proxy' && (
              <div className='space-y-4'>
                <div className='grid grid-cols-1 gap-4'>
                  {/* 豆瓣数据源 */}
                  <div className='p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] space-y-4'>
                    <div className='space-y-2'>
                      <div>
                        <h4 className='text-sm font-medium text-gray-900 dark:text-white'>豆瓣数据代理</h4>
                        <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>选择获取豆瓣数据的方式</p>
                      </div>
                      <div className='relative' data-dropdown='douban-datasource'>
                        <button
                          type='button'
                          onClick={() => setIsDoubanDropdownOpen(!isDoubanDropdownOpen)}
                          className='w-full px-3 py-2 pr-9 border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white text-left'
                        >
                          {doubanDataSourceOptions.find(o => o.value === doubanDataSource)?.label}
                        </button>
                        <ChevronDown className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 transition-transform ${isDoubanDropdownOpen ? 'rotate-180' : ''}`} />
                        {isDoubanDropdownOpen && (
                          <div className='absolute z-50 w-full mt-1 bg-white dark:bg-[#1c1e24] border border-black/[0.08] dark:border-white/[0.1] rounded-xl shadow-xl max-h-52 overflow-auto'>
                            {doubanDataSourceOptions.map(option => (
                              <button
                                key={option.value}
                                type='button'
                                onClick={() => { handleDoubanDataSourceChange(option.value); setIsDoubanDropdownOpen(false); }}
                                className={`w-full px-3 py-2 text-left text-xs sm:text-sm flex items-center justify-between hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${doubanDataSource === option.value ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400' : 'text-gray-800 dark:text-white/85'}`}
                              >
                                <span className='truncate'>{option.label}</span>
                                {doubanDataSource === option.value && <Check className='w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0 ml-2' />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {getThanksInfo(doubanDataSource) && (
                        <button type='button' onClick={() => window.open(getThanksInfo(doubanDataSource)!.url, '_blank')} className='inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-600 dark:hover:text-white/70'>
                          <span>{getThanksInfo(doubanDataSource)!.text}</span>
                          <ExternalLink className='w-3 h-3' />
                        </button>
                      )}
                      {doubanDataSource === 'custom' && (
                        <input
                          type='text'
                          className='w-full px-3 py-2 border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white'
                          placeholder='例如: https://proxy.example.com/fetch?url='
                          value={doubanProxyUrl}
                          onChange={e => handleDoubanProxyUrlChange(e.target.value)}
                        />
                      )}
                    </div>

                    <div className='border-t border-black/[0.06] dark:border-white/[0.06]' />

                    <div className='space-y-2'>
                      <div>
                        <h4 className='text-sm font-medium text-gray-900 dark:text-white'>豆瓣图片代理</h4>
                        <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>选择获取豆瓣海报图片的方式</p>
                      </div>
                      <div className='relative' data-dropdown='douban-image-proxy'>
                        <button
                          type='button'
                          onClick={() => setIsDoubanImageProxyDropdownOpen(!isDoubanImageProxyDropdownOpen)}
                          className='w-full px-3 py-2 pr-9 border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white text-left'
                        >
                          {doubanImageProxyTypeOptions.find(o => o.value === doubanImageProxyType)?.label}
                        </button>
                        <ChevronDown className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 transition-transform ${isDoubanImageProxyDropdownOpen ? 'rotate-180' : ''}`} />
                        {isDoubanImageProxyDropdownOpen && (
                          <div className='absolute z-50 w-full mt-1 bg-white dark:bg-[#1c1e24] border border-black/[0.08] dark:border-white/[0.1] rounded-xl shadow-xl max-h-52 overflow-auto'>
                            {doubanImageProxyTypeOptions.map(option => (
                              <button
                                key={option.value}
                                type='button'
                                onClick={() => { handleDoubanImageProxyTypeChange(option.value); setIsDoubanImageProxyDropdownOpen(false); }}
                                className={`w-full px-3 py-2 text-left text-xs sm:text-sm flex items-center justify-between hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${doubanImageProxyType === option.value ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400' : 'text-gray-800 dark:text-white/85'}`}
                              >
                                <span className='truncate'>{option.label}</span>
                                {doubanImageProxyType === option.value && <Check className='w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0 ml-2' />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {doubanImageProxyType === 'custom' && (
                        <input
                          type='text'
                          className='w-full px-3 py-2 border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white'
                          placeholder='例如: https://proxy.example.com/fetch?url='
                          value={doubanImageProxyUrl}
                          onChange={e => handleDoubanImageProxyUrlChange(e.target.value)}
                        />
                      )}
                    </div>
                  </div>

                  {/* Bangumi 代理 */}
                  <div className='p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] space-y-4'>
                    <div className='space-y-2'>
                      <div>
                        <h4 className='text-sm font-medium text-gray-900 dark:text-white'>Bangumi 数据代理</h4>
                        <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>服务器无法直连 api.bgm.tv 时可切换反代</p>
                      </div>
                      <div className='relative' data-dropdown='bangumi-api'>
                        <button
                          type='button'
                          onClick={() => setIsBangumiApiDropdownOpen(!isBangumiApiDropdownOpen)}
                          className='w-full px-3 py-2 pr-9 border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white text-left'
                        >
                          {bangumiApiTypeOptions.find(o => o.value === bangumiApiType)?.label}
                        </button>
                        <ChevronDown className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 transition-transform ${isBangumiApiDropdownOpen ? 'rotate-180' : ''}`} />
                        {isBangumiApiDropdownOpen && (
                          <div className='absolute z-50 w-full mt-1 bg-white dark:bg-[#1c1e24] border border-black/[0.08] dark:border-white/[0.1] rounded-xl shadow-xl max-h-52 overflow-auto'>
                            {bangumiApiTypeOptions.map(option => (
                              <button
                                key={option.value}
                                type='button'
                                onClick={() => { handleBangumiApiTypeChange(option.value); setIsBangumiApiDropdownOpen(false); }}
                                className={`w-full px-3 py-2 text-left text-xs sm:text-sm flex items-center justify-between hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${bangumiApiType === option.value ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400' : 'text-gray-800 dark:text-white/85'}`}
                              >
                                <span className='truncate'>{option.label}</span>
                                {bangumiApiType === option.value && <Check className='w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0 ml-2' />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {bangumiApiType === 'custom' && (
                        <input
                          type='text'
                          className='w-full px-3 py-2 border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white'
                          placeholder='例如: https://bgm-proxy.example.com'
                          value={bangumiApiProxy}
                          onChange={e => handleBangumiApiProxyChange(e.target.value)}
                        />
                      )}
                    </div>

                    <div className='border-t border-black/[0.06] dark:border-white/[0.06]' />

                    <div className='space-y-2'>
                      <div>
                        <h4 className='text-sm font-medium text-gray-900 dark:text-white'>Bangumi 图片代理</h4>
                        <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>选择获取 Bangumi 封面图片的方式</p>
                      </div>
                      <div className='relative' data-dropdown='bangumi-image-proxy'>
                        <button
                          type='button'
                          onClick={() => setIsBangumiImageProxyDropdownOpen(!isBangumiImageProxyDropdownOpen)}
                          className='w-full px-3 py-2 pr-9 border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white text-left'
                        >
                          {bangumiImageProxyTypeOptions.find(o => o.value === bangumiImageProxyType)?.label}
                        </button>
                        <ChevronDown className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 transition-transform ${isBangumiImageProxyDropdownOpen ? 'rotate-180' : ''}`} />
                        {isBangumiImageProxyDropdownOpen && (
                          <div className='absolute z-50 w-full mt-1 bg-white dark:bg-[#1c1e24] border border-black/[0.08] dark:border-white/[0.1] rounded-xl shadow-xl max-h-52 overflow-auto'>
                            {bangumiImageProxyTypeOptions.map(option => (
                              <button
                                key={option.value}
                                type='button'
                                onClick={() => { handleBangumiImageProxyTypeChange(option.value); setIsBangumiImageProxyDropdownOpen(false); }}
                                className={`w-full px-3 py-2 text-left text-xs sm:text-sm flex items-center justify-between hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${bangumiImageProxyType === option.value ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400' : 'text-gray-800 dark:text-white/85'}`}
                              >
                                <span className='truncate'>{option.label}</span>
                                {bangumiImageProxyType === option.value && <Check className='w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0 ml-2' />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {bangumiImageProxyType === 'custom' && (
                        <input
                          type='text'
                          className='w-full px-3 py-2 border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white'
                          placeholder='例如: https://proxy.example.com/fetch?url='
                          value={bangumiImageProxyUrl}
                          onChange={e => handleBangumiImageProxyUrlChange(e.target.value)}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'search' && (
              <div className='rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.06] dark:divide-white/[0.06]'>
                <div className='flex items-center justify-between gap-4 px-4 py-3.5'>
                  <div>
                    <h4 className='text-sm font-medium text-gray-900 dark:text-white'>默认聚合搜索结果</h4>
                    <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>搜索时默认按标题和年份聚合显示结果</p>
                  </div>
                  <Toggle checked={defaultAggregateSearch} onChange={handleAggregateToggle} />
                </div>
                <div className='flex items-center justify-between gap-4 px-4 py-3.5'>
                  <div>
                    <h4 className='text-sm font-medium text-gray-900 dark:text-white'>优选和测速</h4>
                    <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>如出现播放器劫持问题可关闭</p>
                  </div>
                  <Toggle checked={enableOptimization} onChange={handleOptimizationToggle} />
                </div>
                <div className='flex items-center justify-between gap-4 px-4 py-3.5'>
                  <div>
                    <h4 className='text-sm font-medium text-gray-900 dark:text-white'>流式搜索输出</h4>
                    <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>启用搜索结果实时流式输出，关闭后使用一次性返回</p>
                  </div>
                  <Toggle checked={fluidSearch} onChange={handleFluidSearchToggle} />
                </div>
                <div className='flex items-center justify-between gap-4 px-4 py-3.5'>
                  <div>
                    <h4 className='text-sm font-medium text-gray-900 dark:text-white'>精确搜索</h4>
                    <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>开启后过滤掉标题不包含搜索词的内容</p>
                  </div>
                  <Toggle checked={exactSearch} onChange={handleExactSearchToggle} />
                </div>
                <div className='flex items-center justify-between gap-4 px-4 py-3.5'>
                  <div>
                    <h4 className='text-sm font-medium text-gray-900 dark:text-white'>IPTV 浏览器直连</h4>
                    <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>开启时需浏览器自备 Allow CORS 扩展</p>
                  </div>
                  <Toggle checked={liveDirectConnect} onChange={handleLiveDirectConnectToggle} />
                </div>
              </div>
            )}

            {activeTab === 'playback' && (
              <div className='space-y-3'>
                {/* 播放缓冲优化 */}
                <div className='p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] space-y-3'>
                  <div>
                    <h4 className='text-sm font-medium text-gray-900 dark:text-white'>播放缓冲优化</h4>
                    <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>根据网络环境选择合适的缓冲模式，减少播放卡顿</p>
                  </div>
                  <div className='grid grid-cols-1 sm:grid-cols-3 gap-2.5'>
                    {bufferModeOptions.map(option => {
                      const isSelected = playerBufferMode === option.value;
                      const ModeIcon = option.Icon;
                      return (
                        <button
                          key={option.value}
                          type='button'
                          onClick={() => handleBufferModeChange(option.value)}
                          className={`p-3 rounded-xl border transition-colors duration-200 text-left flex flex-col gap-2 ${
                            isSelected
                              ? 'border-sky-500/50 bg-sky-500/[0.08] dark:bg-sky-400/[0.1]'
                              : 'border-black/[0.08] dark:border-white/[0.08] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className='flex items-center justify-between w-full'>
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isSelected ? 'bg-sky-500/15 text-sky-500 dark:text-sky-400' : 'bg-black/[0.05] dark:bg-white/[0.07] text-gray-500 dark:text-white/55'}`}>
                              <ModeIcon className='w-3.5 h-3.5' strokeWidth={1.85} />
                            </div>
                            <div className={`w-4 h-4 rounded-full flex items-center justify-center transition-opacity ${isSelected ? 'bg-sky-500 text-white opacity-100' : 'opacity-0'}`}>
                              <Check className='w-2.5 h-2.5' strokeWidth={3} />
                            </div>
                          </div>
                          <div>
                            <div className='text-xs font-medium text-gray-900 dark:text-white'>{option.label}</div>
                            <p className='text-[11px] text-gray-500 dark:text-white/45 mt-0.5 leading-snug'>{option.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 跳过与记录开关组 */}
                <div className='rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.06] dark:divide-white/[0.06]'>
                  <div className='flex items-center justify-between gap-4 px-4 py-3'>
                    <div>
                      <h5 className='text-sm font-medium text-gray-900 dark:text-white'>启用自动跳过片头片尾</h5>
                      <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>关闭则显示手动跳过按钮</p>
                    </div>
                    <Toggle checked={enableAutoSkip} onChange={handleEnableAutoSkipToggle} />
                  </div>
                  <div className='flex items-center justify-between gap-4 px-4 py-3'>
                    <div>
                      <h5 className='text-sm font-medium text-gray-900 dark:text-white'>片尾自动播放下一集</h5>
                      <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>片尾结束时自动连播下一集</p>
                    </div>
                    <Toggle checked={enableAutoNextEpisode} onChange={handleEnableAutoNextEpisodeToggle} />
                  </div>
                  <div className='flex items-center justify-between gap-4 px-4 py-3'>
                    <div>
                      <h5 className='text-sm font-medium text-gray-900 dark:text-white'>清空记录确认提示</h5>
                      <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>点击清空按钮时弹出二次确认框</p>
                    </div>
                    <Toggle checked={requireClearConfirmation} onChange={handleRequireClearConfirmationToggle} />
                  </div>
                  <div className='px-4 py-3 space-y-3'>
                    <div className='flex items-center justify-between gap-4'>
                      <div>
                        <h5 className='text-sm font-medium text-gray-900 dark:text-white'>继续观看进度筛选</h5>
                        <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>
                          {enableContinueWatchingFilter ? `仅显示进度 ${continueWatchingMinProgress}% - ${continueWatchingMaxProgress}% 的记录` : '已关闭，显示所有播放超过 2 分钟的内容'}
                        </p>
                      </div>
                      <Toggle checked={enableContinueWatchingFilter} onChange={handleEnableContinueWatchingFilterToggle} />
                    </div>
                    {enableContinueWatchingFilter && (
                      <div className='grid grid-cols-2 gap-3 pt-1'>
                        <div>
                          <label className='block text-[11px] text-gray-500 dark:text-white/45 mb-1'>最小进度 (%)</label>
                          <input
                            type='number' min='0' max='100'
                            className='w-full px-3 py-1.5 border border-black/[0.08] dark:border-white/[0.1] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white tabular-nums'
                            value={continueWatchingMinProgress}
                            onChange={e => handleContinueWatchingMinProgressChange(Math.max(0, Math.min(100, parseInt(e.target.value) || 0)))}
                          />
                        </div>
                        <div>
                          <label className='block text-[11px] text-gray-500 dark:text-white/45 mb-1'>最大进度 (%)</label>
                          <input
                            type='number' min='0' max='100'
                            className='w-full px-3 py-1.5 border border-black/[0.08] dark:border-white/[0.1] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40 bg-white dark:bg-white/[0.05] text-gray-900 dark:text-white tabular-nums'
                            value={continueWatchingMaxProgress}
                            onChange={e => handleContinueWatchingMaxProgressChange(Math.max(0, Math.min(100, parseInt(e.target.value) || 100)))}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className='flex items-start gap-2 text-xs text-gray-500 dark:text-white/45 bg-black/[0.02] dark:bg-white/[0.03] p-3 rounded-xl border border-black/[0.05] dark:border-white/[0.06]'>
                  <Info className='w-3.5 h-3.5 mt-0.5 shrink-0 opacity-70' strokeWidth={1.75} />
                  <span>以上跳过设置作为新视频的默认配置，单个视频可在播放页中单独微调。</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );

  return createPortal(panel, document.body);
});

SettingsPanel.displayName = 'SettingsPanel';
