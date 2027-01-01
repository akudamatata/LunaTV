/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { memo } from 'react';

interface LoadingProgressIndicatorProps {
  loadingStage: 'searching' | 'preferring' | 'fetching' | 'ready';
}

/**
 * 加载进度指示器组件（Apple 影院极简细轨风格）
 */
const LoadingProgressIndicator = memo(function LoadingProgressIndicator({
  loadingStage,
}: LoadingProgressIndicatorProps) {
  const step =
    loadingStage === 'searching' || loadingStage === 'fetching'
      ? 1
      : loadingStage === 'preferring'
      ? 2
      : 3;

  const width = step === 1 ? '34%' : step === 2 ? '68%' : '100%';

  return (
    <div className='w-64 mx-auto space-y-3'>
      <div className='flex justify-center items-center gap-2'>
        {[1, 2, 3].map((dot) => (
          <span
            key={dot}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              dot === step
                ? 'w-5 bg-sky-400'
                : dot < step
                ? 'w-1.5 bg-sky-400/60'
                : 'w-1.5 bg-black/15 dark:bg-white/15'
            }`}
          />
        ))}
      </div>

      {/* 2px 极简细进度条 */}
      <div className='w-full bg-black/[0.08] dark:bg-white/[0.1] rounded-full h-1 overflow-hidden'>
        <div
          className='h-full bg-sky-400 rounded-full transition-all duration-500 ease-out'
          style={{ width }}
        />
      </div>
    </div>
  );
});

export default LoadingProgressIndicator;
