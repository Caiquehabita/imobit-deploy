import { useState, useEffect, useId } from "react";

export function AnimatedLogo({ size = 40, className = "" }: { size?: number; className?: string }) {
  const [mounted, setMounted] = useState(false);
  const uid = useId().replace(/:/g, "");

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const grad1 = `logoGrad1-${uid}`;
  const grad2 = `logoGrad2-${uid}`;
  const glow = `logoGlow-${uid}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      data-testid="animated-logo"
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="overflow-visible"
      >
        <defs>
          <linearGradient id={grad1} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="50%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
          <linearGradient id={grad2} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <filter id={glow}>
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke={`url(#${grad1})`}
          strokeWidth="2"
          opacity="0.3"
          className={`transition-all duration-1000 ${mounted ? "opacity-30" : "opacity-0"}`}
        >
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 50 50"
            to="360 50 50"
            dur="20s"
            repeatCount="indefinite"
          />
        </circle>

        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke={`url(#${grad2})`}
          strokeWidth="1.5"
          strokeDasharray="8 4"
          opacity="0.2"
        >
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="360 50 50"
            to="0 50 50"
            dur="15s"
            repeatCount="indefinite"
          />
        </circle>

        <g filter={`url(#${glow})`}>
          <path
            d="M50 20 L30 45 L30 72 L45 72 L45 55 L55 55 L55 72 L70 72 L70 45 Z"
            fill={`url(#${grad1})`}
            className={`transition-all duration-700 ${mounted ? "opacity-100" : "opacity-0"}`}
            style={{ transformOrigin: "50px 50px" }}
          >
            <animate
              attributeName="d"
              values="M50 20 L30 45 L30 72 L45 72 L45 55 L55 55 L55 72 L70 72 L70 45 Z;M50 18 L28 44 L28 74 L44 74 L44 56 L56 56 L56 74 L72 74 L72 44 Z;M50 20 L30 45 L30 72 L45 72 L45 55 L55 55 L55 72 L70 72 L70 45 Z"
              dur="4s"
              repeatCount="indefinite"
            />
          </path>

          <rect
            x="22"
            y="70"
            width="56"
            height="3"
            rx="1.5"
            fill={`url(#${grad1})`}
            opacity="0.6"
            className={`transition-all duration-700 delay-300 ${mounted ? "opacity-60" : "opacity-0"}`}
          />
        </g>

        <circle cx="50" cy="16" r="2" fill="#10b981" opacity="0.8">
          <animate attributeName="opacity" values="0.4;1;0.4" dur="2s" repeatCount="indefinite" />
          <animate attributeName="r" values="1.5;2.5;1.5" dur="2s" repeatCount="indefinite" />
        </circle>
      </svg>
    </div>
  );
}

export function AnimatedLogoText({ className = "", darkText = false }: { className?: string; darkText?: boolean }) {
  return (
    <span className={`font-bold tracking-tight ${className}`} data-testid="logo-text">
      <span className="bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-400 bg-clip-text text-transparent">
        imo
      </span>
      <span className={darkText ? "text-foreground" : "text-white"}>bit</span>
    </span>
  );
}
