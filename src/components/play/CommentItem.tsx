/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { memo } from 'react';
import { Star, ThumbsUp } from 'lucide-react';

interface CommentItemProps {
  comment: any;
}

/**
 * 单个评论项组件（Apple 影院暗色玻璃卡片）
 */
const CommentItem = memo(function CommentItem({ comment }: CommentItemProps) {
  return (
    <div className='rounded-xl p-4 bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors'>
      <div className='flex items-start gap-3'>
        {/* 用户头像 */}
        <div className='shrink-0'>
          {comment.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={comment.avatar}
              alt={comment.username}
              className='w-8 h-8 rounded-full object-cover border border-black/[0.06] dark:border-white/[0.1]'
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <div className='w-8 h-8 rounded-full bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center text-xs font-medium text-gray-600 dark:text-white/70'>
              {comment.username?.charAt(0) || '?'}
            </div>
          )}
        </div>

        {/* 短评内容 */}
        <div className='flex-1 min-w-0'>
          <div className='flex items-center justify-between gap-2 mb-1.5'>
            <div className='flex items-center gap-2 min-w-0 flex-wrap'>
              <span className='text-xs font-semibold text-gray-900 dark:text-white/90 truncate'>
                {comment.username}
              </span>

              {comment.rating > 0 && (
                <div className='flex items-center gap-0.5'>
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3 h-3 ${
                        i < comment.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-black/15 dark:text-white/15'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {comment.useful_count > 0 && (
              <span className='inline-flex items-center gap-1 text-[11px] text-gray-400 dark:text-white/40 tabular-nums shrink-0'>
                <ThumbsUp className='w-3 h-3' />
                {comment.useful_count}
              </span>
            )}
          </div>

          <p className='text-xs sm:text-[13px] text-gray-700 dark:text-white/75 leading-relaxed whitespace-pre-wrap'>
            {comment.content}
          </p>

          {(comment.time || comment.location) && (
            <div className='mt-2 text-[11px] text-gray-400 dark:text-white/35 tabular-nums'>
              {comment.time}
              {comment.location && ` · ${comment.location}`}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default CommentItem;
