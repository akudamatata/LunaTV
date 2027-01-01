import { LucideIcon } from 'lucide-react';
import React from 'react';

interface SectionTitleProps {
  title: string;
  icon?: LucideIcon;
  iconColor?: string;
}

export default function SectionTitle({
  title,
  icon: Icon,
  iconColor = 'text-gray-500 dark:text-white/55',
}: SectionTitleProps) {
  return (
    <div className='inline-flex items-center gap-2'>
      {Icon && (
        <Icon
          size={18}
          strokeWidth={1.75}
          className={`${iconColor} shrink-0`}
        />
      )}
      <h2 className='text-lg sm:text-xl font-semibold tracking-tight text-gray-900 dark:text-white/95'>
        {title}
      </h2>
    </div>
  );
}
