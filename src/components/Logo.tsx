import React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ size = 40, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="FasalSetu Logo"
    >
      <rect width="120" height="120" rx="26" fill="#7b2d8e" />
      {/* Flat bridge deck line */}
      <path d="M22 78 H98" stroke="#ffffff" strokeWidth="6.5" strokeLinecap="round" />
      {/* Bridge arch */}
      <path d="M28 78 C36 48, 84 48, 92 78" stroke="#ffffff" strokeWidth="6.5" strokeLinecap="round" />
      {/* Bridge vertical struts */}
      <path
        d="M40 78 V62 M60 78 V55 M80 78 V62"
        stroke="#ffffff"
        strokeWidth="4.5"
        strokeLinecap="round"
        opacity="0.88"
      />
      {/* Green leaf sprouting from centre of arch */}
      <path d="M60 55 C60 40, 72 28, 84 28 C84 42, 72 53, 60 55 Z" fill="#7ddf9b" />
      <path d="M60 55 C54 44, 44 38, 38 39 C40 48, 49 55, 60 55 Z" fill="#7ddf9b" opacity="0.92" />
      <path
        d="M60 55 C67 45, 74 37, 81 31"
        stroke="#1b4d2e"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
};
