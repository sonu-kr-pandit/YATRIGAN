import React from 'react';

export function YatriganLogo({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="यात्रीगण Logo"
    >
      <defs>
        <linearGradient id="ygTrainGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="ygGlassGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="ygTrackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>

      {/* Railway Tracks Perspective */}
      <path
        d="M10 44L17 34M38 44L31 34"
        stroke="url(#ygTrackGrad)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M13 41H35"
        stroke="#CBD5E1"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.8"
      />
      <path
        d="M16 36H32"
        stroke="#94A3B8"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.6"
      />

      {/* Modern High-Speed Locomotive Cowl */}
      <path
        d="M15 13C15 6.5 19 3.5 24 3.5C29 3.5 33 6.5 33 13V26.5C33 30 30 32.5 24 32.5C18 32.5 15 30 15 26.5V13Z"
        fill="url(#ygTrainGrad)"
      />

      {/* Windshield Cockpit */}
      <path
        d="M18 11.5C18 8.5 20.2 7 24 7C27.8 7 30 8.5 30 11.5V16.5C30 17.8 28.5 18.5 24 18.5C19.5 18.5 18 17.8 18 16.5V11.5Z"
        fill="url(#ygGlassGrad)"
      />

      {/* Aerodynamic Center Nose Stripe */}
      <path
        d="M24 19.5V26"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.95"
      />

      {/* Dual High-Beam Headlights */}
      <circle cx="18.5" cy="27.5" r="2.2" fill="#FEF08A" />
      <circle cx="29.5" cy="27.5" r="2.2" fill="#FEF08A" />
      <circle cx="18.5" cy="27.5" r="1" fill="#FFFFFF" />
      <circle cx="29.5" cy="27.5" r="1" fill="#FFFFFF" />
    </svg>
  );
}
