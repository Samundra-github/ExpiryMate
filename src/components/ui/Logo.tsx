import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', showWordmark = true }) => {
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textClass =
    size === 'sm'
      ? 'text-base font-bold'
      : size === 'lg'
        ? 'text-2xl font-bold'
        : 'text-[17px] font-bold';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconDim}
        aria-hidden="true"
      >
        {/* Rounded Calendar Frame */}
        <rect
          x="3"
          y="6"
          width="30"
          height="27"
          rx="8"
          fill="#2E7D5B"
        />
        {/* Calendar Top Binding Rings */}
        <rect x="10.5" y="2.5" width="3.2" height="7" rx="1.6" fill="#1F5B41" />
        <rect x="22.3" y="2.5" width="3.2" height="7" rx="1.6" fill="#1F5B41" />
        {/* Subtle Calendar Header Rule */}
        <path d="M3 13.5H33" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.25" />
        {/* Integrated Leaf-Checkmark Emblem */}
        <path
          d="M12.2 22.2L16.3 26.2L24.5 17.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24.5 17.5C24.5 17.5 24.8 21.8 21.6 24.1"
          stroke="#BCE3CF"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className={`${textClass} tracking-tight text-[#181D1A] font-[var(--font-display)] whitespace-nowrap`}>
          ExpiryMate
        </span>
      )}
    </div>
  );
};
