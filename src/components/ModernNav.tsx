/* eslint-disable @typescript-eslint/no-explicit-any */

'use client';

import {
  Calendar,
  Cat,
  Clover,
  Film,
  Globe,
  Home,
  Menu,
  MoreHorizontal,
  PlaySquare,
  Radio,
  Search,
  Sparkles,
  Star,
  Tv,
  X,
} from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { FastLink } from './FastLink';
import { useSite } from './SiteProvider';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

interface NavItem {
  icon: any;
  label: string;
  href: string;
}

interface ModernNavProps {
  showAIButton?: boolean;
  onAIButtonClick?: () => void;
}

const HOME_TABS: Array<{ key: 'home' | 'favorites'; label: string }> = [
  { key: 'home', label: '首页' },
  { key: 'favorites', label: '收藏' },
];

export default function ModernNav({
  showAIButton = false,
  onAIButtonClick,
}: ModernNavProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { siteName } = useSite();

  const [active, setActive] = useState(pathname);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [navSearchQuery, setNavSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [homeTab, setHomeTab] = useState<'home' | 'favorites'>('home');

  const [menuItems, setMenuItems] = useState<NavItem[]>([
    { icon: Film, label: '电影', href: '/douban?type=movie' },
    { icon: Tv, label: '剧集', href: '/douban?type=tv' },
    { icon: PlaySquare, label: '短剧', href: '/shortdrama' },
    { icon: Cat, label: '动漫', href: '/douban?type=anime' },
    { icon: Clover, label: '综艺', href: '/douban?type=show' },
    { icon: Globe, label: '源浏览器', href: '/source-browser' },
  ]);

  useEffect(() => {
    const runtimeConfig = (window as any).RUNTIME_CONFIG;
    setMenuItems((prev) => {
      const next = [...prev];
      if (runtimeConfig?.ENABLE_WEB_LIVE && !next.some((i) => i.href === '/live')) {
        next.push({ icon: Radio, label: '直播', href: '/live' });
      }
      if (
        runtimeConfig?.CUSTOM_CATEGORIES?.length > 0 &&
        !next.some((i) => i.href === '/douban?type=custom')
      ) {
        next.push({ icon: Star, label: '自定义', href: '/douban?type=custom' });
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const top =
        document.body.scrollTop ||
        document.documentElement.scrollTop ||
        window.scrollY ||
        0;
      setScrolled(top > 40);
    };
    onScroll();
    document.body.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.body.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
    };
  }, [pathname]);

  useEffect(() => {
    const queryString = searchParams.toString();
    const fullPath = queryString ? `${pathname}?${queryString}` : pathname;
    setActive(fullPath);
    if (pathname === '/') {
      const tab = searchParams.get('tab');
      if (tab === 'favorites' || tab === 'home') {
        setHomeTab(tab);
      } else {
        setHomeTab('home');
      }
    }
  }, [pathname, searchParams]);

  const handleHomeTab = (tab: 'home' | 'favorites') => {
    setHomeTab(tab);
    if (pathname === '/') {
      window.dispatchEvent(new CustomEvent('lunatv:home-tab', { detail: tab }));
    } else {
      router.push(tab === 'home' ? '/' : `/?tab=${tab}`);
    }
  };

  useEffect(() => {
    if (searchOpen) {
      const t = setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [searchOpen]);

  const handleNavSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = navSearchQuery.trim();
    if (!q) {
      setSearchOpen(false);
      return;
    }
    setSearchOpen(false);
    setNavSearchQuery('');
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const isActive = (href: string) => {
    const typeMatch = href.match(/type=([^&]+)/)?.[1];
    const decodedActive = decodeURIComponent(active);
    const decodedHref = decodeURIComponent(href);
    return (
      decodedActive === decodedHref ||
      (decodedActive.startsWith('/douban') &&
        Boolean(typeMatch) &&
        decodedActive.includes(`type=${typeMatch}`))
    );
  };

  const isHomeOverlay = pathname === '/' && homeTab === 'home' && !scrolled;
  const isPlayOverlay = pathname === '/play' && !scrolled;
  const isOverlayNav = isHomeOverlay;

  return (
    <>
      {/* 顶部极简导航栏（纯 CSS dark: 控制零水合闪烁：首页全屏剧照上始终透明暗渐变，播放页随主题透明融合） */}
      <nav
        className={`hidden md:block fixed top-0 left-0 right-0 z-50 transition-[background-color,backdrop-filter] duration-300 ${
          isHomeOverlay
            ? 'bg-gradient-to-b from-black/65 via-black/25 to-transparent border-b-0 shadow-none'
            : isPlayOverlay
              ? 'bg-gradient-to-b from-[#f5f5f7]/85 via-[#f5f5f7]/40 to-transparent dark:from-black/65 dark:via-black/25 dark:to-transparent border-b-0 shadow-none'
              : 'bg-[#f5f5f7]/85 dark:bg-[#0e0f12]/85 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08]'
        }`}
      >
        <div className='max-w-[2560px] mx-auto px-4 sm:px-6 lg:px-8'>
          <div className='relative flex items-center justify-between h-16'>
            {/* 左侧：抽屉菜单按钮 + Logo（抽屉打开时隐藏避免重影） */}
            <div
              className={`flex items-center gap-2.5 shrink-0 transition-opacity duration-200 ${
                drawerOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <button
                onClick={() => setDrawerOpen(true)}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-200 active:scale-95 ${
                  isOverlayNav
                    ? 'text-white/90 hover:text-white hover:bg-white/15'
                    : 'text-gray-700 dark:text-gray-200 hover:bg-gray-900/[0.06] dark:hover:bg-white/10'
                }`}
                aria-label='打开导航菜单'
              >
                <Menu className='w-5 h-5' strokeWidth={1.9} />
              </button>
              <FastLink href='/' className='shrink-0'>
                <span
                  className={`text-lg font-semibold tracking-tight transition-colors duration-200 ${
                    isOverlayNav ? 'text-white' : 'text-gray-900 dark:text-white'
                  }`}
                >
                  {siteName}
                </span>
              </FastLink>
            </div>

            {/* 中央：仅在首页显示极简毛玻璃「首页 / 收藏 / 想看」胶囊 */}
            {pathname === '/' && (
              <div className='absolute left-1/2 -translate-x-1/2'>
                <div
                  className={`inline-flex items-center rounded-full p-1 gap-0.5 backdrop-blur-xl border transition-colors duration-200 ${
                    isOverlayNav
                      ? 'bg-black/35 border-white/15'
                      : 'bg-gray-100/90 dark:bg-white/[0.07] border-gray-200/70 dark:border-white/10'
                  }`}
                >
                  {HOME_TABS.map((t) => {
                    const activeTab = homeTab === t.key;
                    return (
                      <button
                        key={t.key}
                        onClick={() => handleHomeTab(t.key)}
                        className={`px-4 py-1 text-[13px] font-medium rounded-full transition-[background-color,color] duration-200 whitespace-nowrap ${
                          isOverlayNav
                            ? activeTab
                              ? 'bg-white/25 text-white'
                              : 'text-white/70 hover:text-white'
                            : activeTab
                              ? 'bg-white dark:bg-white/15 text-gray-900 dark:text-white shadow-sm'
                              : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 右侧：内联展开搜索框 + AI + 主题切换 + 用户头像 */}
            <div className='flex items-center gap-1.5 shrink-0'>
              <form
                onSubmit={handleNavSearchSubmit}
                className={`relative flex items-center transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  searchOpen ? 'w-52 sm:w-64' : 'w-9'
                }`}
              >
                <div
                  className={`flex items-center w-full h-9 rounded-full overflow-hidden transition-[background-color,border-color,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    searchOpen
                      ? isOverlayNav
                        ? 'bg-black/45 backdrop-blur-xl border border-white/20 pl-3 pr-1'
                        : 'bg-black/[0.05] dark:bg-white/[0.08] backdrop-blur-xl border border-black/[0.08] dark:border-white/15 pl-3 pr-1'
                      : 'border border-transparent'
                  }`}
                >
                  {searchOpen && (
                    <input
                      ref={searchInputRef}
                      type='text'
                      value={navSearchQuery}
                      onChange={(e) => setNavSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setSearchOpen(false);
                          setNavSearchQuery('');
                        }
                      }}
                      onBlur={() => {
                        if (!navSearchQuery.trim()) setSearchOpen(false);
                      }}
                      placeholder='搜索影片、剧集、演员...'
                      className={`w-full bg-transparent text-xs sm:text-sm focus:outline-none ${
                        isOverlayNav
                          ? 'text-white placeholder-white/55'
                          : 'text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-white/40'
                      }`}
                    />
                  )}
                  <button
                    type={searchOpen && navSearchQuery.trim() ? 'submit' : 'button'}
                    onMouseDown={(e) => {
                      // 避免点击图标时输入框提前 blur 收起
                      if (searchOpen) e.preventDefault();
                    }}
                    onClick={() => {
                      if (!searchOpen) {
                        setSearchOpen(true);
                      } else if (navSearchQuery.trim()) {
                        router.push(`/search?q=${encodeURIComponent(navSearchQuery.trim())}`);
                        setSearchOpen(false);
                        setNavSearchQuery('');
                      } else {
                        setSearchOpen(false);
                      }
                    }}
                    className={`inline-flex items-center justify-center shrink-0 rounded-full transition-colors duration-200 active:scale-95 ${
                      searchOpen ? 'w-7 h-7' : 'w-9 h-9'
                    } ${
                      isOverlayNav
                        ? 'text-white/90 hover:text-white hover:bg-white/15'
                        : 'text-gray-700 dark:text-gray-200 hover:bg-gray-900/[0.06] dark:hover:bg-white/10'
                    }`}
                    aria-label='搜索'
                  >
                    <Search className='w-[17px] h-[17px]' strokeWidth={1.9} />
                  </button>
                </div>
              </form>
              {showAIButton && onAIButtonClick && (
                <button
                  onClick={onAIButtonClick}
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-200 active:scale-95 ${
                    isOverlayNav
                      ? 'text-white/90 hover:text-white hover:bg-white/15'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-900/[0.06] dark:hover:bg-white/10'
                  }`}
                  aria-label='AI 推荐'
                >
                  <Sparkles className='w-[18px] h-[18px]' strokeWidth={1.9} />
                </button>
              )}
              <ThemeToggle overlay={isHomeOverlay} />
              <UserMenu overlay={isHomeOverlay} />
            </div>
          </div>
        </div>
      </nav>

      {/* 左侧可折叠媒体库抽屉（Emby 风格，60fps GPU 合成层优化） */}
      <div
        className={`fixed inset-0 z-[60] transition-[opacity,visibility] duration-250 ${
          drawerOpen ? 'opacity-100 visible pointer-events-auto' : 'opacity-0 invisible pointer-events-none'
        }`}
        aria-hidden={!drawerOpen}
      >
        {/* 遮罩（移除实时模糊，消除全屏剧照掉帧） */}
        <div
          className='absolute inset-0 bg-black/60'
          onClick={() => setDrawerOpen(false)}
        />
        {/* 抽屉本体（近实色高质感深空灰 + GPU 合成层） */}
        <aside
          className={`absolute top-0 bottom-0 left-0 w-64 bg-white/97 dark:bg-[#111216]/96 border-r border-black/[0.06] dark:border-white/[0.08] flex flex-col will-change-transform transform-gpu transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* 抽屉头部 */}
          <div className='flex items-center justify-between h-16 px-4 shrink-0'>
            <FastLink
              href='/'
              onClick={() => setDrawerOpen(false)}
              className='text-lg font-semibold tracking-tight text-gray-900 dark:text-white'
            >
              {siteName}
            </FastLink>
            <button
              onClick={() => setDrawerOpen(false)}
              className='inline-flex items-center justify-center w-8 h-8 rounded-full text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors'
              aria-label='关闭导航菜单'
            >
              <X className='w-4 h-4' />
            </button>
          </div>

          {/* 导航列表（已移除重复搜索框，统一由顶栏右上角展开） */}
          <div className='flex-1 overflow-y-auto px-3 pt-1 pb-6 space-y-5'>
            <div>
              <FastLink
                href='/'
                onClick={() => setDrawerOpen(false)}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  pathname === '/'
                    ? 'bg-black/[0.07] dark:bg-white/[0.12] text-gray-900 dark:text-white'
                    : 'text-gray-600 dark:text-white/65 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <Home className='w-[18px] h-[18px]' strokeWidth={1.65} />
                <span>首页</span>
              </FastLink>
            </div>

            <div>
              <div className='px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500'>
                媒体库
              </div>
              <div className='space-y-0.5'>
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  const activeItem = isActive(item.href);
                  return (
                    <FastLink
                      key={item.href}
                      href={item.href}
                      useTransitionNav
                      onClick={() => {
                        setActive(item.href);
                        setDrawerOpen(false);
                      }}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                        activeItem
                          ? 'bg-black/[0.07] dark:bg-white/[0.12] text-gray-900 dark:text-white'
                          : 'text-gray-600 dark:text-white/65 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-gray-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className='w-[18px] h-[18px] shrink-0' strokeWidth={1.65} />
                      <span>{item.label}</span>
                    </FastLink>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* 移动端更多菜单 */}
      {showMoreMenu && (
        <div
          className='md:hidden fixed inset-0 bg-black/50 backdrop-blur-sm'
          style={{ zIndex: 2147483647 }}
          onClick={() => setShowMoreMenu(false)}
        >
          <div
            className='absolute bottom-20 left-3 right-3 bg-white/95 dark:bg-[#16171a]/95 backdrop-blur-2xl rounded-2xl border border-gray-200/70 dark:border-white/10 overflow-hidden'
            onClick={(e) => e.stopPropagation()}
          >
            <div className='flex items-center justify-between px-5 py-3.5 border-b border-gray-200/50 dark:border-white/[0.08]'>
              <h3 className='text-sm font-semibold text-gray-900 dark:text-white'>媒体库</h3>
              <button
                onClick={() => setShowMoreMenu(false)}
                className='p-1.5 rounded-full hover:bg-gray-200/50 dark:hover:bg-white/10 transition-colors'
              >
                <X className='w-4 h-4 text-gray-600 dark:text-gray-400' />
              </button>
            </div>
            <div className='grid grid-cols-4 gap-2 p-3'>
              {menuItems.map((item) => {
                const Icon = item.icon;
                const activeItem = isActive(item.href);
                return (
                  <FastLink
                    key={item.label}
                    href={item.href}
                    useTransitionNav
                    onClick={() => {
                      setActive(item.href);
                      setShowMoreMenu(false);
                    }}
                    className='flex flex-col items-center gap-1.5 p-2.5 rounded-xl transition-colors active:scale-95 hover:bg-gray-100/70 dark:hover:bg-white/[0.07]'
                  >
                    <div
                      className={`flex items-center justify-center w-10 h-10 rounded-xl ${
                        activeItem
                          ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-950'
                          : 'bg-gray-100 dark:bg-white/[0.08] text-gray-600 dark:text-gray-300'
                      }`}
                    >
                      <Icon className='w-5 h-5' strokeWidth={1.8} />
                    </div>
                    <span className='text-[11px] font-medium text-gray-700 dark:text-gray-300'>
                      {item.label}
                    </span>
                  </FastLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 移动端底部导航（播放页隐藏以释放观影沉浸空间） */}
      {pathname !== '/play' && (
        <nav
          className='md:hidden fixed left-0 right-0 z-40 bg-[#f5f5f7]/88 dark:bg-[#0d0e11]/92 backdrop-blur-xl border-t border-black/[0.06] dark:border-white/[0.08]'
          style={{
            bottom: 0,
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <div className='flex items-center justify-around h-14 px-2'>
            {[
              { icon: Home, label: '首页', href: '/' },
              { icon: Search, label: '搜索', href: '/search' },
              { icon: Film, label: '电影', href: '/douban?type=movie' },
              { icon: Tv, label: '剧集', href: '/douban?type=tv' },
            ].map((item) => {
              const Icon = item.icon;
              const activeItem = item.href === '/' ? pathname === '/' : isActive(item.href);
              return (
                <FastLink
                  key={item.href}
                  href={item.href}
                  useTransitionNav
                  onClick={() => setActive(item.href)}
                  className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors ${
                    activeItem
                      ? 'text-gray-900 dark:text-white'
                      : 'text-gray-400 dark:text-gray-500'
                  }`}
                >
                  <Icon className='w-5 h-5' strokeWidth={activeItem ? 2.1 : 1.7} />
                  <span className='text-[10px] font-medium'>{item.label}</span>
                </FastLink>
              );
            })}
            <button
              onClick={() => setShowMoreMenu(true)}
              className='flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-gray-400 dark:text-gray-500'
            >
              <MoreHorizontal className='w-5 h-5' strokeWidth={1.7} />
              <span className='text-[10px] font-medium'>更多</span>
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
