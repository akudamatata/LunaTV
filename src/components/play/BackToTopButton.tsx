/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { memo } from 'react';
import { ChevronUp } from 'lucide-react';

interface BackToTopButtonProps {
  show: boolean;
  onClick: () => void;
}

/**
 * 返回顶部按钮组件 - 独立拆分以优化性能
 * 使用 React.memo 防止不必要的重新渲染
 */
const BackToTopButton = memo(function BackToTopButton({
  show,
  onClick,
}: BackToTopButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`fixed z-500 w-10 h-10 rounded-full bg-black/70 dark:bg-white/15 hover:bg-black/85 dark:hover:bg-white/25 border border-white/15 text-white backdrop-blur-md shadow-lg transition-all duration-200 flex items-center justify-center active:scale-95 ${
        show
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
      style={{
        position: 'fixed',
        right: '1.5rem',
        bottom: typeof window !== 'undefined' && window.innerWidth < 768 ? '5rem' : '1.5rem',
        left: 'auto'
      }}
      aria-label='返回顶部'
    >
      <ChevronUp className='w-5 h-5' strokeWidth={1.9} />
    </button>
  );
});

export default BackToTopButton;
