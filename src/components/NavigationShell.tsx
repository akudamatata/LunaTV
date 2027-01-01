'use client';

import { Sparkles } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { isAIRecommendFeatureDisabled } from '@/lib/ai-recommend.client';

import AIRecommendModal from './AIRecommendModal';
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
  const { siteName } = useSite();
  const isStandalone = isStandaloneRoute(pathname);

  // AI 推荐功能
  const [showAIRecommendModal, setShowAIRecommendModal] = useState(false);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(true);

  useEffect(() => {
    const disabled = isAIRecommendFeatureDisabled();
    setAiEnabled(!disabled);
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

  return (
    <>
      {/* Modern Navigation - Top (Desktop) & Bottom (Mobile) */}
      <ModernNav
        showAIButton={aiEnabled ?? false}
        onAIButtonClick={() => setShowAIRecommendModal(true)}
      />

      {/* 移动端头部 - Logo和用户菜单 */}
      <div className='md:hidden fixed top-0 left-0 right-0 z-40 bg-white/90 dark:bg-gray-900/90 backdrop-blur-md shadow-sm'>
        <div className='flex items-center justify-between h-11 px-4'>
          {/* Logo */}
          <div className='text-base font-semibold tracking-tight text-gray-900 dark:text-white'>
            {siteName}
          </div>

          {/* AI Button, Theme Toggle & User Menu */}
          <div className='flex items-center gap-1.5'>
            {aiEnabled && (
              <button
                onClick={() => setShowAIRecommendModal(true)}
                className='inline-flex items-center justify-center w-8 h-8 rounded-full text-gray-700 dark:text-white/80 hover:bg-black/[0.06] dark:hover:bg-white/10 active:scale-95 transition-colors duration-200'
                aria-label='AI 推荐'
              >
                <Sparkles className='h-4 w-4' strokeWidth={1.8} />
              </button>
            )}
            <ThemeToggle />
            <UserMenu />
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
