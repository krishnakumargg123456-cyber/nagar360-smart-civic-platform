import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { NAGAR_ASSETS } from '../lib/assets';

interface NagarLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
  showTagline?: boolean;
  onClick?: () => void;
}

export function NagarLogo({
  variant = 'light',
  compact = false,
  showTagline = true,
  onClick,
}: NagarLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isDark = variant === 'dark';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex items-center gap-2.5 text-left focus:outline-none ${
        onClick ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl ${
          compact ? 'h-9 w-9' : 'h-11 w-11'
        } ${isDark ? 'bg-white/95 p-0.5 shadow-sm' : 'bg-white p-0.5'}`}
      >
        {!imgFailed ? (
          <img
            src={NAGAR_ASSETS.logo}
            alt="NAGAR360 emblem"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <MapPin className="h-5 w-5 text-[#159447]" />
        )}
      </div>
      <div className="min-w-0 leading-none">
        <div
          className={`font-display font-extrabold tracking-tight whitespace-nowrap ${
            compact ? 'text-lg' : 'text-[22px]'
          }`}
        >
          <span className={isDark ? 'text-white' : 'text-[#071B35]'}>NAGAR</span>
          <span className={isDark ? 'text-[#34D399]' : 'text-[#159447]'}>360</span>
        </div>
        {showTagline && (
          <p
            className={`mt-1 truncate text-[10px] font-medium tracking-wide whitespace-nowrap ${
              isDark ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Smarter Cities. Better Tomorrow.
          </p>
        )}
      </div>
    </button>
  );
}
