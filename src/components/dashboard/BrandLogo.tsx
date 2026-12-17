'use client';

interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-2.5">
      {/* Squircle mark: deep teal in light mode, crisp white in dark mode */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#0F5F57] dark:bg-white">
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-9 w-9"
          aria-hidden="true"
        >
          {/* Dotted autopilot orbit */}
          <circle
            cx="20"
            cy="20"
            r="12.5"
            className="stroke-white/40 dark:stroke-[#0F5F57]/35"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="1.5 3.6"
          />
          {/* Upper-left wing */}
          <path
            d="M10.5 19.2L28.5 12.2L17.4 22.8L10.5 19.2Z"
            className="fill-white dark:fill-[#0F5F57]"
          />
          {/* Lower-right shaded wing */}
          <path
            d="M28.5 12.2L20.8 29.5L17.4 22.8L28.5 12.2Z"
            className="fill-[#B7DDD7] dark:fill-[#7FC3B8]"
          />
          {/* Center fold accent */}
          <path
            d="M28.5 12.2L17.4 22.8L19.1 25.1L28.5 12.2Z"
            className="fill-[#8EC8BE] dark:fill-[#3D8D83]"
          />
        </svg>
      </div>

      {!compact && (
        <div className="leading-[1.12]">
          <p className="text-[15px] font-semibold tracking-tight text-ink">Outreach</p>
          <p className="text-[15px] font-semibold tracking-tight text-[#0F5F57] dark:text-[#5FB3A7]">
            Autopilot
          </p>
        </div>
      )}
    </div>
  );
}
