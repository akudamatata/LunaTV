'use client';

interface VideoLoadingOverlayProps {
  isVisible: boolean;
  loadingStage: 'sourceChanging' | 'initing';
}

export default function VideoLoadingOverlay({
  isVisible,
  loadingStage,
}: VideoLoadingOverlayProps) {
  if (!isVisible) return null;

  return (
    <div className='absolute inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-40 transition-opacity duration-200'>
      <div className='flex flex-col items-center gap-3.5 px-6 text-center'>
        <div className='relative w-10 h-10'>
          <div className='absolute inset-0 rounded-full border-2 border-white/15' />
          <div className='absolute inset-0 rounded-full border-2 border-transparent border-t-sky-400 animate-spin' />
        </div>
        <p className='text-xs sm:text-sm font-medium text-white/85'>
          {loadingStage === 'sourceChanging' ? '正在切换播放源...' : '正在加载视频...'}
        </p>
      </div>
    </div>
  );
}
