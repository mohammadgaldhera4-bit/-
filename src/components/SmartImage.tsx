import { useState } from 'react';
import { IceCreamBowl } from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SmartImage({ src, alt, className = '' }: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FBF2F7] via-[#F1F5F9] to-[#E2E8F0] text-[#7E1D5B] ${className}`}
        role="img"
        aria-label={alt}
      >
        <IceCreamBowl className="w-10 h-10 opacity-70" />
        <span className="mt-2 text-xs font-medium text-slate-600 px-3 text-center truncate max-w-full">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
