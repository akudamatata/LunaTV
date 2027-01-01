'use client';

interface CollapseButtonProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

export default function CollapseButton({
  isCollapsed,
  onToggle,
}: CollapseButtonProps) {
  return (
    <button
      onClick={onToggle}
      className='hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.09] text-xs font-medium text-gray-700 dark:text-white/80 transition-colors active:scale-95'
      title={isCollapsed ? '显示选集面板' : '隐藏选集面板'}
    >
      <svg
        className={`w-3.5 h-3.5 text-gray-500 dark:text-white/55 transition-transform duration-200 ${
          isCollapsed ? 'rotate-180' : 'rotate-0'
        }`}
        fill='none'
        stroke='currentColor'
        viewBox='0 0 24 24'
      >
        <path
          strokeLinecap='round'
          strokeLinejoin='round'
          strokeWidth='2'
          d='M9 5l7 7-7 7'
        />
      </svg>
      <span>{isCollapsed ? '展开选集' : '收起选集'}</span>
    </button>
  );
}
