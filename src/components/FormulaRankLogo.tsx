interface FormulaRankLogoProps {
  size?: "sm" | "md";
  showSubtitle?: boolean;
}

/**
 * Custom vector brand mark adapting the FormulaRank emblem and typography
 * (interlocking aerodynamic F-ribbons, diagonal checkered flags, and dual-tone
 * wordmark) directly onto the dark telemetry canvas.
 */
export function FormulaRankLogo({
  size = "md",
  showSubtitle = false,
}: FormulaRankLogoProps) {
  const iconClass = size === "sm" ? "h-8 w-11" : "h-10 w-14";
  const wordmarkClass =
    size === "sm" ? "text-[15px] leading-none" : "text-[19px] leading-none";

  return (
    <div className="inline-flex shrink-0 items-center gap-2.5 select-none">
      {/* Custom SVG Emblem: Checkered Flags + Interlocking White & Crimson Ribbons */}
      <svg
        viewBox="0 0 108 76"
        className={`${iconClass} shrink-0 overflow-visible`}
        role="img"
        aria-label="FormulaRank emblem"
      >
        <g transform="translate(16, 4) skewX(-10)">
          {/* Top-left checkered flag cascade (3-2-1) */}
          <g fill="#f4f5f7">
            <rect x="0" y="6" width="7" height="7" />
            <rect x="14" y="6" width="7" height="7" />
            <rect x="28" y="6" width="7" height="7" />
            <rect x="7" y="13" width="7" height="7" />
            <rect x="21" y="13" width="7" height="7" />
            <rect x="14" y="20" width="7" height="7" />
          </g>

          {/* Outer sweeping F ribbon (adapted to crisp white on dark background) */}
          <path
            d="M 32 66 C 35.5 64 37 60 37 54 L 37 15 C 37 9 40 6 47 6 L 77 6 C 75.5 13 71 17 63 17 L 47 17 L 47 36 L 68 36 C 67 42 63 45 57 45 L 47 45 L 47 56 C 47 62 43 66 36 66 Z"
            fill="#f4f5f7"
          />

          {/* Inner nested crimson racing ribbon */}
          <path
            d="M 45.5 66 C 48.5 64 50 60 50 54 L 50 31 C 50 25 53 22 60 22 L 83 22 C 81.5 29 77 33 69 33 L 59 33 L 59 56 C 59 62 55 66 49 66 Z"
            fill="#e10600"
          />

          {/* Bottom-right checkered flag cascade (1-2-3) */}
          <g fill="#f4f5f7">
            <rect x="74" y="48" width="7" height="7" />
            <rect x="67" y="55" width="7" height="7" />
            <rect x="81" y="55" width="7" height="7" />
            <rect x="60" y="62" width="7" height="7" />
            <rect x="74" y="62" width="7" height="7" />
            <rect x="88" y="62" width="7" height="7" />
          </g>
        </g>
      </svg>

      {/* Wordmark + optional RACE TRACKER subtitle */}
      <div className="flex flex-col">
        <span
          className={`whitespace-nowrap font-bold italic lowercase tracking-tight ${wordmarkClass}`}
          style={{ fontFamily: "var(--font-display), sans-serif" }}
        >
          <span className="text-[#e10600]">for</span>
          <span className="text-white">mularank</span>
        </span>
        {showSubtitle && (
          <span className="mt-1 whitespace-nowrap font-mono text-[8px] font-medium uppercase tracking-[0.38em] text-zinc-400">
            Race Tracker
          </span>
        )}
      </div>
    </div>
  );
}
