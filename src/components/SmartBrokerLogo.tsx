import React from 'react';

interface SmartBrokerLogoProps {
  variant?: 'full' | 'icon' | 'compact';
  className?: string;
  iconOnly?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  lightText?: boolean;
}

export const SmartBrokerLogo: React.FC<SmartBrokerLogoProps> = ({
  variant = 'full',
  className = '',
  iconOnly = false,
  size = 'md',
  lightText = false,
}) => {
  const sizeMap = {
    sm: { iconHeight: 24, textClass: 'text-md' },
    md: { iconHeight: 34, textClass: 'text-base' },
    lg: { iconHeight: 44, textClass: 'text-xl' },
    xl: { iconHeight: 60, textClass: 'text-3xl' },
  };

  const { iconHeight, textClass } = sizeMap[size];

  // Unique SmartBroker Emblem: Sleek modern geometric shield with interlocking tech nodes & checkmark
  const SmartShieldIcon = (
    <svg
      viewBox="0 0 120 120"
      className="h-full w-auto select-none"
      style={{ height: iconHeight }}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="sbPrimaryGrad" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="sbEmeraldGrad" x1="20" y1="20" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="sbBlueGrad" x1="40" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>

      {/* Outer Shield Base */}
      <path
        d="M 60 10 C 85 10 102 18 108 22 C 108 55 98 88 60 112 C 22 88 12 55 12 22 C 18 18 35 10 60 10 Z"
        fill="url(#sbPrimaryGrad)"
        stroke="#334155"
        strokeWidth="2"
      />

      {/* Inner Geometric Shield Accent - Emerald Facet */}
      <path
        d="M 60 22 C 78 22 92 28 96 32 C 96 58 88 80 60 100 L 60 22 Z"
        fill="url(#sbEmeraldGrad)"
        opacity="0.9"
      />

      {/* Inner Geometric Shield Accent - Blue Facet */}
      <path
        d="M 60 22 C 42 22 28 28 24 32 C 24 58 32 80 60 100 L 60 22 Z"
        fill="url(#sbBlueGrad)"
        opacity="0.9"
      />

      {/* Center White Smart Check / Node Emblem */}
      <path
        d="M 40 60 L 52 72 L 80 44"
        stroke="#FFFFFF"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Tech node glowing dots */}
      <circle cx="60" cy="22" r="3.5" fill="#FFFFFF" />
      <circle cx="60" cy="100" r="3.5" fill="#FFFFFF" />
    </svg>
  );

  if (iconOnly || variant === 'icon') {
    return <div className={`inline-flex items-center ${className}`}>{SmartShieldIcon}</div>;
  }

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {SmartShieldIcon}
      <div className="flex items-center text-left leading-none font-sans">
        <div className={`flex items-center ${textClass} tracking-tight`}>
          <span className={`${lightText ? 'text-white' : 'text-slate-900'} font-semibold tracking-wide`}>Smart</span>
          <span className="text-emerald-600 font-semibold tracking-wide">Broker</span>
        </div>
      </div>
    </div>
  );
};
