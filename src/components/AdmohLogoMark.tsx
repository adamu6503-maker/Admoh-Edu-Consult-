import { useId } from 'react';

interface AdmohLogoMarkProps {
  className?: string;
}

export function AdmohLogoMark({ className = 'h-10 w-10 shrink-0' }: AdmohLogoMarkProps) {
  const uid = useId();
  const skyId = `${uid}-sky`;
  const goldId = `${uid}-gold`;

  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={skyId} x1="12" y1="10" x2="36" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#60A5FA" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={goldId} x1="6" y1="31" x2="36" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F59E0B" />
          <stop offset="1" stopColor="#FCD34D" />
        </linearGradient>
      </defs>
      <rect width="44" height="44" rx="11" fill="#0B3C8A" />
      <rect
        x="0.75"
        y="0.75"
        width="42.5"
        height="42.5"
        rx="10.25"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />
      <path d="M22 6L34 11.2L22 16.4L10 11.2L22 6Z" fill="#FFFFFF" />
      <path d="M32.4 11.9V17.4" stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32.4" cy="18.3" r="1.4" fill="#FBBF24" />
      <path d="M22 18.2L13.5 31H18.4L22 24.8L25.6 31H30.5L22 18.2Z" fill={`url(#${skyId})`} />
      <path
        d="M9.5 32.5C15.5 29.5 27 25.5 35.5 19.5C30 28.5 19.5 33.8 10.5 35.2C9.2 35.4 8.5 33.1 9.5 32.5Z"
        fill={`url(#${goldId})`}
      />
      <path
        d="M9.5 36.2C14.5 34.8 18.8 35.2 22 37C25.2 35.2 29.5 34.8 34.5 36.2"
        stroke="#FFFFFF"
        strokeOpacity="0.9"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
