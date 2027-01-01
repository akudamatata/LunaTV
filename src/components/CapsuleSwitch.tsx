/* eslint-disable react-hooks/exhaustive-deps */

import React, { useEffect, useRef, useState } from 'react';

interface CapsuleSwitchProps {
  options: { label: string; value: string }[];
  active: string;
  onChange: (value: string) => void;
  className?: string;
}

const CapsuleSwitch: React.FC<CapsuleSwitchProps> = ({
  options,
  active,
  onChange,
  className,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicatorStyle, setIndicatorStyle] = useState<{
    left: number;
    width: number;
  }>({ left: 0, width: 0 });

  const activeIndex = options.findIndex((opt) => opt.value === active);

  const updateIndicatorPosition = () => {
    if (
      activeIndex >= 0 &&
      buttonRefs.current[activeIndex] &&
      containerRef.current
    ) {
      const button = buttonRefs.current[activeIndex];
      const container = containerRef.current;
      if (button && container) {
        const buttonRect = button.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();

        if (buttonRect.width > 0) {
          setIndicatorStyle({
            left: buttonRect.left - containerRect.left,
            width: buttonRect.width,
          });
        }
      }
    }
  };

  useEffect(() => {
    updateIndicatorPosition();
    window.addEventListener('resize', updateIndicatorPosition);
    return () => window.removeEventListener('resize', updateIndicatorPosition);
  }, [activeIndex, options.length]);

  return (
    <div className='max-w-full overflow-x-auto scrollbar-hide'>
      <div
        ref={containerRef}
        className={`relative inline-flex items-center bg-gray-100/90 dark:bg-white/[0.06] border border-gray-200/70 dark:border-white/10 rounded-full p-1 backdrop-blur-md ${
          className || ''
        }`}
      >
        {indicatorStyle.width > 0 && (
          <div
            className='absolute top-1 bottom-1 bg-white dark:bg-white/15 rounded-full shadow-sm transition-[transform,width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]'
            style={{
              width: `${indicatorStyle.width}px`,
              transform: `translateX(${indicatorStyle.left - 4}px)`,
            }}
          />
        )}

        {options.map((opt, index) => {
          const isActive = active === opt.value;
          return (
            <button
              key={opt.value}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              onClick={() => onChange(opt.value)}
              className={`relative z-10 min-w-[68px] sm:min-w-[84px] px-4 py-1.5 sm:py-2 text-xs sm:text-sm rounded-full font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap active:scale-[0.98] ${
                isActive
                  ? 'text-gray-900 dark:text-white'
                  : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default CapsuleSwitch;
