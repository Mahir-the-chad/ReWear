import { useState } from 'react';
import { Scissors } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel = 'Garment photo',
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 text-center ${className}`}
        style={{
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--ink-muted)',
        }}
        role="img"
        aria-label={alt}
      >
        <Scissors className="h-5 w-5 opacity-60" aria-hidden="true" />
        <span className="px-3 text-xs font-medium">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
