import React, { useEffect, useState } from 'react';
import { getGradeColors } from '../lib/gradeColors';
import { GradeLetter } from '../types';

interface GradeRingProps {
  grade: GradeLetter;
  score: number;
  ariaLabel?: string;
}

export const GradeRing: React.FC<GradeRingProps> = ({ grade, score, ariaLabel }) => {
  const safeScore = Math.min(100, Math.max(0, Math.round(score)));
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(safeScore);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 900);
      setShown(Math.round(safeScore * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [safeScore]);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const color = getGradeColors(grade).foreground;

  return (
    <div
      className="relative w-28 h-28 shrink-0 fs-pop"
      role="img"
      aria-label={ariaLabel || `Grade ${grade}, quality score ${safeScore} out of 100`}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="var(--fs-border)"
          strokeWidth="10"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[36px] font-semibold leading-none" style={{ color }}>
          {grade}
        </span>
        <span className="font-mono-num text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
          {shown}/100
        </span>
      </div>
    </div>
  );
};
