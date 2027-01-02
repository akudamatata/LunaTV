'use client';

import { ChevronLeft, Sparkles } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { isAIRecommendFeatureDisabled } from '@/lib/ai-recommend.client';

import AIRecommendModal from './AIRecommendModal';
import { FastLink } from './FastLink';
import ModernNav from './ModernNav';
import { useSite } from './SiteProvider';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

// 不需要导航栏的独立路由
const STANDALONE_ROUTES = [
  '/login',
  '/register',
  '/oidc-register',
  '/warning',
  '/source-test',
];

function isStandaloneRoute(pathname: string) {
  return STANDALONE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export default function NavigationShell() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { siteName } = useSite();
  const isStandalone = isStandaloneRoute(pathname);

  // AI 推荐功能
  const [showAIRecommendModal, setShowAIRecommendModal] = useState(false);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(true);
  const [scrolled, setScrolled] = useState(false);
  const [homeTab, setHomeTab] = useState<'home' | 'favorites'>('home');

  useEffect(() => {
    const disabled = isAIRecommendFeatureDisabled();
    setAiEnabled(!disabled);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const top =
        document.body.scrollTop ||
        document.documentElement.scrollTop ||
        window.scrollY ||
        0;
      setScrolled(top > 36);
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
    if (pathname === '/') {
      const tab = searchParams.get('tab');
      setHomeTab(tab === 'favorites' ? 'favorites' : 'home');
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    const onHomeTab = (e: Event) => {
      const detail = (e as CustomEvent<'home' | 'favorites'>).detail;
      if (detail === 'home' || detail === 'favorites') {
        setHomeTab(detail);
      }
    };
    window.addEventListener('lunatv:home-tab', onHomeTab);
    return () => window.removeEventListener('lunatv:home-tab', onHomeTab);
  }, []);

  // 路由切换时强制重置所有可能存在的滚动容器，避免新页面顶部被固定导航栏遮挡
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname]);

  // 独立路由不显示导航栏
  if (isStandalone) {
    return null;
  }

  const isHomeOverlay = pathname === '/' && homeTab === 'home' && !scrolled;
  const isPlayOverlay = pathname === '/play' && !scrolled;
  const isPlayPage = pathname === '/play';

  return (
    <>
      {/* Modern Navigation - Top (Desktop) & Bottom (Mobile) */}
      <ModernNav
        showAIButton={aiEnabled ?? false}
        onAIButtonClick={() => setShowAIRecommendModal(true)}
      />

      {/* 移动端沉浸顶栏（与桌面端一致：首页透明暗渐变顶满屏，播放页透明融色+返回键，滚动/其他页 Apple 毛玻璃） */}
      <div
        className={`md:hidden fixed top-0 left-0 right-0 z-40 transition-[background-color,backdrop-filter] duration-300 ${
          isHomeOverlay
            ? 'bg-gradient-to-b from-black/65 via-black/25 to-transparent border-b-0 shadow-none'
            : isPlayOverlay
              ? 'bg-gradient-to-b from-[#f5f5f7]/80 via-[#f5f5f7]/30 to-transparent dark:from-[#09090b]/70 dark:via-[#09090b]/25 dark:to-transparent border-b-0 shadow-none'
              : 'bg-[#f5f5f7]/85 dark:bg-[#0e0f12]/85 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08]'
        }`}
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className='flex items-center justify-between h-11 px-4'>
          {/* 左侧：播放页显示返回按钮，其余页显示 Logo */}
          {isPlayPage ? (
            <button
              type='button'
              onClick={() => {
                if (window.history.length > 1) {
                  router.back();
                } else {
                  router.push('/');
                }
              }}
              className='inline-flex items-center gap-0.5 -ml-1.5 px-2 py-1 rounded-full text-sm font-medium text-gray-900 dark:text-white hover:bg-black/[0.06] dark:hover:bg-white/10 active:scale-95 transition-colors'
              aria-label='返回'
            >
              <ChevronLeft className='w-5 h-5' strokeWidth={2} />
              <span>返回</span>
            </button>
          ) : (
            <FastLink
              href='/'
              className={`text-base font-semibold tracking-tight transition-colors duration-200 ${
                isHomeOverlay ? 'text-white' : 'text-gray-900 dark:text-white'
              }`}
            >
              {siteName}
            </FastLink>
          )}

          {/* 右侧：AI 推荐、主题切换与用户菜单 */}
          <div className='flex items-center gap-1'>
            {aiEnabled && (
              <button
                onClick={() => setShowAIRecommendModal(true)}
                className={`inline-flex items-center justify-center w-8 h-8 rounded-full active:scale-95 transition-colors duration-200 ${
                  isHomeOverlay
                    ? 'text-white/90 hover:text-white hover:bg-white/15'
                    : 'text-gray-700 dark:text-white/80 hover:bg-black/[0.06] dark:hover:bg-white/10'
                }`}
                aria-label='AI 推荐'
              >
                <Sparkles className='h-4 w-4' strokeWidth={1.8} />
              </button>
            )}
            <ThemeToggle overlay={isHomeOverlay} />
            <UserMenu overlay={isHomeOverlay} />
          </div>
        </div>
      </div>

      {/* AI 推荐弹窗 */}
      <AIRecommendModal
        isOpen={showAIRecommendModal}
        onClose={() => setShowAIRecommendModal(false)}
      />
    </>
  );
}
