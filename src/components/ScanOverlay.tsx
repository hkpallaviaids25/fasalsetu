import React from 'react';

interface ScanOverlayProps {
  src: string;
  alt: string;
  analyzing: boolean;
  label?: string;
}

const CORNER_CLASSES = [
  'top-3 left-3 border-t-2 border-l-2',
  'top-3 right-3 border-t-2 border-r-2',
  'bottom-3 left-3 border-b-2 border-l-2',
  'bottom-3 right-3 border-b-2 border-r-2',
];

export const ScanOverlay: React.FC<ScanOverlayProps> = ({ src, alt, analyzing, label }) => (
  <div className="relative overflow-hidden rounded-xl">
    <img src={src} alt={alt} className="w-full h-52 object-cover" />
    {analyzing && (
      <div className="absolute inset-0" aria-hidden="true">
        <div className="absolute inset-0 bg-black/25" />
        <div className="fs-scan-line" />
        {CORNER_CLASSES.map((corner) => (
          <span
            key={corner}
            className={`absolute w-6 h-6 ${corner}`}
            style={{ borderColor: 'var(--fs-leaf)' }}
          />
        ))}
        {label && (
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[90%] text-center text-[12px] font-semibold px-3 py-1 rounded-full bg-black/65 text-white">
            {label}
          </span>
        )}
      </div>
    )}
  </div>
);
