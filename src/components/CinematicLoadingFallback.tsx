'use client';

import { useEffect, useState } from 'react';

const loadingMessages = [
  '正在准备片单...',
  '正在加载影片信息...',
  '即将呈现精彩内容...',
];

export function CinematicLoadingFallback() {
  const [messageIndex, setMessageIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % loadingMessages.length);
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className={`min-h-screen flex items-center justify-center bg-white dark:bg-[#09090b] transition-opacity duration-300 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className='flex flex-col items-center gap-4 px-6 text-center'>
        <div className='relative w-10 h-10'>
          <div className='absolute inset-0 rounded-full border-2 border-black/10 dark:border-white/12' />
          <div className='absolute inset-0 rounded-full border-2 border-transparent border-t-sky-400 animate-spin' />
        </div>
        <p className='text-sm font-medium text-gray-600 dark:text-white/65'>
          {loadingMessages[messageIndex]}
        </p>
      </div>
    </div>
  );
}
