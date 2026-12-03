import { useState } from 'react';
import { ICON_SIZE, isCdnUrl, selectIconSize } from '@/utils/Utility';

const DEFAULT_ICON = '🏅';

function BadgeImage({ preferredUrl, originalUrl, className }) {
  const [src, setSrc] = useState(preferredUrl);
  if (!src) return <span className={className} aria-hidden="true">{DEFAULT_ICON}</span>;

  return (
    <img
      className={className}
      src={src}
      alt=""
      draggable={false}
      loading="lazy"
      onError={() => setSrc(src === originalUrl ? null : originalUrl)}
    />
  );
}

export default function BadgeIcon({ icon, className, size = ICON_SIZE.MEDIUM }) {
  const value = typeof icon === 'string' ? icon.trim() : '';
  if (!/^https?:\/\//i.test(value)) {
    return <span className={className} aria-hidden="true">{value || DEFAULT_ICON}</span>;
  }

  const preferredUrl = isCdnUrl(value) ? selectIconSize(value, size) : value;
  return (
    <BadgeImage
      key={`${size}:${value}`}
      preferredUrl={preferredUrl}
      originalUrl={value}
      className={className}
    />
  );
}
