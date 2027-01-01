/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { memo } from 'react';
import { ExternalLink, MessageSquare } from 'lucide-react';
import CommentItem from './CommentItem';

interface CommentSectionProps {
  comments: any[];
  loading: boolean;
  error: string | null;
  videoDoubanId?: string | number;
}

/**
 * 评论区组件（Apple 影院暗色玻璃风格、无 Emoji）
 */
const CommentSection = memo(function CommentSection({
  comments,
  loading,
  error,
  videoDoubanId,
}: CommentSectionProps) {
  if (loading || error || !comments || comments.length === 0) {
    return null;
  }

  return (
    <div className='pt-1 space-y-4'>
      <div className='flex items-center justify-between'>
        <h3 className='text-sm font-semibold text-gray-900 dark:text-white/90 flex items-center gap-2'>
          <MessageSquare className='w-4 h-4 text-sky-400' />
          <span>豆瓣短评</span>
          <span className='text-xs font-normal text-gray-400 dark:text-white/40 tabular-nums'>
            {comments.length}
          </span>
        </h3>

        {videoDoubanId && (
          <a
            href={`https://movie.douban.com/subject/${videoDoubanId}/comments?status=P`}
            target='_blank'
            rel='noopener noreferrer'
            className='inline-flex items-center gap-1 text-xs font-medium text-sky-500 dark:text-sky-400 hover:text-sky-400 dark:hover:text-sky-300 transition-colors'
          >
            <span>查看更多</span>
            <ExternalLink className='w-3 h-3' />
          </a>
        )}
      </div>

      <div className='grid grid-cols-1 md:grid-cols-2 gap-3'>
        {comments.slice(0, 10).map((comment: any, index: number) => (
          <CommentItem key={index} comment={comment} />
        ))}
      </div>
    </div>
  );
});

export default CommentSection;
