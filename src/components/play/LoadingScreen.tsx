/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { memo } from 'react';
import PageLayout from '@/components/PageLayout';
import LoadingProgressIndicator from './LoadingProgressIndicator';
import SpeedTestProgress from './SpeedTestProgress';

interface LoadingScreenProps {
  loadingStage: 'searching' | 'preferring' | 'fetching' | 'ready';
  loadingMessage: string;
  speedTestProgress?: {
    current: number;
    total: number;
    currentSource: string;
    result?: string;
  } | null;
}

/**
 * 加载状态组件 - 独立拆分以优化性能
 * 使用 React.memo 防止不必要的重新渲染
 */
const LoadingScreen = memo(function LoadingScreen({
  loadingStage,
  loadingMessage,
  speedTestProgress,
}: LoadingScreenProps) {
  return (
    <PageLayout activePath='/play'>
      <div className='flex items-center justify-center min-h-[calc(100vh-80px)] bg-transparent'>
        <div className='text-center max-w-sm w-full mx-auto px-6 space-y-6'>
          {/* Apple TV+ 极简细圆环加载指示器 */}
          <div className='flex justify-center'>
            <div className='relative w-12 h-12'>
              <div className='absolute inset-0 rounded-full border-2 border-black/10 dark:border-white/12' />
              <div className='absolute inset-0 rounded-full border-2 border-transparent border-t-sky-400 animate-spin' />
            </div>
          </div>

          {/* 进度指示器 */}
          <LoadingProgressIndicator loadingStage={loadingStage} />

          {/* 加载消息 */}
          <div className='space-y-3'>
            <p className='text-sm sm:text-base font-medium tracking-tight text-gray-800 dark:text-white/90'>
              {loadingMessage}
            </p>

            {speedTestProgress && (
              <SpeedTestProgress progress={speedTestProgress} />
            )}
          </div>
        </div>
      </div>
    </PageLayout>
  );
});

export default LoadingScreen;
