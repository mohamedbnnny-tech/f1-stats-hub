"use client";

import { useState } from "react";

interface DriverAvatarProps {
  src: string | null;
  acronym: string;
  fullName: string;
  teamColour: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Renders an official F1 driver headshot with a team-colored ring and
 * automatic initials fallback if the remote CDN asset fails or is missing.
 */
export function DriverAvatar({
  src,
  acronym,
  fullName,
  teamColour,
  size = "md",
}: DriverAvatarProps) {
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === "sm"
      ? "h-8 w-8 text-[10px]"
      : size === "lg"
      ? "h-14 w-14 text-sm"
      : "h-10 w-10 text-xs";

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-[#161922] ${sizeClass}`}
      style={{ borderColor: teamColour }}
      title={fullName}
    >
      {src && !failed ? (
        // Using standard <img> ensures instant client fallback without Next Image domain errors
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={fullName}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-top"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="font-mono font-bold tracking-tight text-zinc-200">
          {acronym}
        </span>
      )}
    </div>
  );
}
