/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { ChevronLeft, ChevronRight, MoreHorizontal, Play, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { memo, useState } from 'react';

import { useAutoplay } from './hooks/useAutoplay';
import { useSwipeGesture } from './hooks/useSwipeGesture';

interface BannerItem {
  id: string | number;
  title: string;
  description?: string;
  poster: string;
  backdrop?: string;
  year?: string;
  rate?: string;
  douban_id?: number;
  type?: string;
  trailerUrl?: string;
  tmdbLogo?: string;
}

interface HeroBannerProps {
  items: BannerItem[];
  autoPlayInterval?: number;
  showControls?: boolean;
  showIndicators?: boolean;
  enableVideo?: boolean;
}

function getProxiedImageUrl(url: string) {
  if (!url) return url;
  if (url.includes('douban') || url.includes('doubanio')) {
    return `/api/image-proxy?url=${encodeURIComponent(url)}`;
  }
  return url;
}

function getHDBackdrop(url?: string) {
  if (!url) return url;
  return url
    .replace('/view/photo/s/', '/view/photo/l/')
    .replace('/view/photo/m/', '/view/photo/l/')
    .replace('/view/photo/sqxs/', '/view/photo/l/')
    .replace('/s_ratio_poster/', '/l_ratio_poster/')
    .replace('/m_ratio_poster/', '/l_ratio_poster/');
}

function HeroBanner({
  items,
  autoPlayInterval = 8000,
  showControls = true,
  showIndicators = true,
}: HeroBannerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % items.length);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const handleIndicatorClick = (index: number) => {
    if (index === currentIndex) return;
    setCurrentIndex(index);
  };

  useAutoplay({
    currentIndex,
    isHovered,
    autoPlayInterval,
    itemsLength: items.length,
    onNext: handleNext,
  });

  const swipeHandlers = useSwipeGesture({
    onSwipeLeft: handleNext,
    onSwipeRight: handlePrev,
  });

  if (!items || items.length === 0) {
    return null;
  }

  const currentItem = items[currentIndex];
  const playHref =
    currentItem.type === 'shortdrama'
      ? `/play?title=${encodeURIComponent(currentItem.title)}&shortdrama_id=${currentItem.id}`
      : `/play?title=${encodeURIComponent(currentItem.title)}${currentItem.year ? `&year=${currentItem.year}` : ''}${currentItem.douban_id ? `&douban_id=${currentItem.douban_id}` : ''}${currentItem.type ? `&stype=${currentItem.type}` : ''}`;
  const detailHref =
    currentItem.type === 'shortdrama'
      ? '/shortdrama'
      : `/douban?type=${currentItem.type === 'variety' ? 'show' : currentItem.type || 'movie'}`;

  const typeLabel =
    currentItem.type === 'movie'
      ? '电影'
      : currentItem.type === 'tv'
        ? '剧集'
        : currentItem.type === 'variety'
          ? '综艺'
          : currentItem.type === 'shortdrama'
            ? '短剧'
            : currentItem.type === 'anime'
              ? '动漫'
              : '影视';

  return (
    <div
      className='relative w-full h-[clamp(300px,calc(100vh-480px),62vh)] dark:h-[clamp(340px,calc(100vh-404px),70vh)] rounded-2xl sm:rounded-3xl dark:rounded-none shadow-[0_18px_48px_rgba(0,0,0,0.14)] dark:shadow-none ring-1 ring-black/[0.06] dark:ring-0 overflow-hidden bg-black group select-none'
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      {...swipeHandlers}
    >
      {/* 全屏高清剧照（纯静态图片，不加载任何视频流） */}
      <div className='absolute inset-0'>
        {items.map((item, index) => {
          const prevIndex = (currentIndex - 1 + items.length) % items.length;
          const nextIndex = (currentIndex + 1) % items.length;
          if (index !== currentIndex && index !== prevIndex && index !== nextIndex) {
            return null;
          }

          return (
            <div
              key={item.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                index === currentIndex ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <Image
                src={getProxiedImageUrl(getHDBackdrop(item.backdrop) || item.poster)}
                alt={item.title}
                fill
                className='object-cover object-[50%_22%] contrast-[1.04] saturate-[1.06]'
                priority={index === 0}
                quality={95}
                sizes='100vw'
                unoptimized={
                  item.backdrop?.includes('tmdb.org') ||
                  item.backdrop?.includes('/l/') ||
                  item.backdrop?.includes('/l_ratio_poster/') ||
                  false
                }
              />
            </div>
          );
        })}

        {/* 电影感暗角（浅色悬浮圆角卡片内保留纯净影院暗底，彻底告别灰白雾发脏；深色保持无缝融黑） */}
        <div className='absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/25 dark:from-black dark:via-black/15 dark:to-black/40' />
        <div className='absolute inset-0 bg-gradient-to-r from-black/65 via-black/18 to-black/20' />
      </div>

      {/* 左下角信息区（Emby 最新版风格） */}
      <div className='absolute inset-x-0 bottom-0 z-10 max-w-[2560px] mx-auto px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20 pb-8 sm:pb-10 lg:pb-12'>
        <div className='max-w-xl space-y-3 sm:space-y-4'>
          {currentItem.tmdbLogo ? (
            <div className='max-w-[70%] sm:max-w-[60%]'>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentItem.tmdbLogo}
                alt={currentItem.title}
                className='max-h-14 sm:max-h-20 lg:max-h-24 w-auto object-contain drop-shadow-[0_4px_16px_rgba(0,0,0,0.65)]'
              />
            </div>
          ) : (
            <h1 className='text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-semibold tracking-tight text-white leading-[1.08] drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)]'>
              {currentItem.title}
            </h1>
          )}

          {/* 单行元数据 */}
          <div className='flex items-center gap-2.5 text-xs sm:text-sm text-white/90 flex-wrap'>
            {currentItem.rate && (
              <span className='inline-flex items-center gap-1 font-medium tabular-nums'>
                <Star className='w-3.5 h-3.5 text-amber-400 fill-amber-400' />
                {currentItem.rate}
              </span>
            )}
            {currentItem.year && (
              <span className='tabular-nums text-white/80'>{currentItem.year}</span>
            )}
            <span className='px-2 py-0.5 rounded bg-white/15 backdrop-blur-md text-[11px] sm:text-xs font-medium text-white/90 border border-white/15'>
              {typeLabel}
            </span>
          </div>

          {/* 精简简介 */}
          {currentItem.description && (
            <p className='text-sm sm:text-[15px] text-white/80 line-clamp-2 leading-relaxed max-w-lg drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)]'>
              {currentItem.description}
            </p>
          )}

          {/* 主操作按钮 */}
          <div className='flex items-center gap-2.5 pt-1'>
            <Link
              href={playHref}
              className='inline-flex items-center gap-2 px-6 sm:px-7 py-2.5 bg-white text-gray-950 font-medium rounded-full hover:bg-white/90 transition-[background-color,transform] duration-200 active:scale-[0.97] text-sm sm:text-[15px]'
            >
              <Play className='w-4 h-4 fill-current' />
              <span>播放</span>
            </Link>
            <Link
              href={detailHref}
              className='inline-flex items-center justify-center w-10 h-10 bg-white/15 backdrop-blur-md text-white rounded-full hover:bg-white/25 transition-[background-color,transform] duration-200 active:scale-[0.95] border border-white/20'
              aria-label='更多内容'
            >
              <MoreHorizontal className='w-5 h-5' />
            </Link>
          </div>
        </div>
      </div>

      {/* 左右切换按钮（桌面端悬停淡入） */}
      {showControls && items.length > 1 && (
        <>
          <button
            onClick={handlePrev}
            className='hidden md:flex absolute left-4 lg:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 dark:bg-black/45 backdrop-blur-md text-gray-900 dark:text-white items-center justify-center opacity-0 group-hover:opacity-100 hover:scale-105 transition-[opacity,transform,background-color] duration-200 active:scale-95 border border-black/5 dark:border-white/15'
            aria-label='上一张'
          >
            <ChevronLeft className='w-5 h-5' />
          </button>
          <button
            onClick={handleNext}
            className='hidden md:flex absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 dark:bg-black/45 backdrop-blur-md text-gray-900 dark:text-white items-center justify-center opacity-0 group-hover:opacity-100 hover:scale-105 transition-[opacity,transform,background-color] duration-200 active:scale-95 border border-black/5 dark:border-white/15'
            aria-label='下一张'
          >
            <ChevronRight className='w-5 h-5' />
          </button>
        </>
      )}

      {/* 底部居中圆点指示器 */}
      {showIndicators && items.length > 1 && (
        <div className='absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5'>
          {items.map((_, index) => (
            <button
              key={index}
              onClick={() => handleIndicatorClick(index)}
              className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ease-out ${
                index === currentIndex
                  ? 'w-5 bg-white'
                  : 'w-1.5 bg-white/40 hover:bg-white/70'
              }`}
              aria-label={`跳转到第 ${index + 1} 张`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default memo(HeroBanner);
