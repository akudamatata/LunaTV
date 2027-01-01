/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { memo } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

interface SpeedTestProgressProps {
  progress: {
    current: number;
    total: number;
    currentSource: string;
    result?: string;
  };
}

/**
 * 测速进度组件（Apple 影院极简暗色玻璃风格）
 */
const SpeedTestProgress = memo(function SpeedTestProgress({
  progress,
}: SpeedTestProgressProps) {
  const cleanSourceName = String(progress.currentSource || '').replace(
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?\s*/gu,
    ''
  );
  const pct = Math.min(100, Math.round((progress.current / Math.max(1, progress.total)) * 100));

  return (
    <div className='mt-4 space-y-2.5 text-left'>
      {/* 细轨进度条 */}
      <div className='flex items-center gap-3'>
        <div className='flex-1 h-1 bg-black/[0.08] dark:bg-white/[0.1] rounded-full overflow-hidden'>
          <div
            className='h-full bg-sky-400 rounded-full transition-all duration-300 ease-out'
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className='text-[11px] font-medium text-gray-500 dark:text-white/45 tabular-nums shrink-0'>
          {progress.current}/{progress.total}
        </span>
      </div>

      {/* 当前测试源信息卡片 */}
      <div className='rounded-xl px-3.5 py-2.5 bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08]'>
        <div className='flex items-center gap-2'>
          <span className='w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse shrink-0' />
          <span className='text-xs font-medium text-gray-800 dark:text-white/85 truncate flex-1'>
            {cleanSourceName}
          </span>
        </div>

        {progress.result && (
          <div className='mt-1.5 pl-3.5 flex items-center gap-1.5 text-[11px] tabular-nums'>
            {progress.result === '测速失败' ? (
              <span className='text-rose-400 inline-flex items-center gap-1'>
                <XCircle className='w-3 h-3' />
                连接失败
              </span>
            ) : (
              <span className='text-emerald-400/90 inline-flex items-center gap-1'>
                <CheckCircle2 className='w-3 h-3' />
                {progress.result}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export default SpeedTestProgress;
