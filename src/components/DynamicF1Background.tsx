"use client";

import { useEffect, useRef } from "react";

interface SpeedStreak {
  x: number;
  y: number;
  length: number;
  speed: number;
  opacity: number;
  isRed: boolean;
  width: number;
}

/**
 * Dynamic Formula 1 ambient background featuring:
 * 1. Animated wind-tunnel / aerodynamic speed streaks on an HTML5 canvas
 * 2. Glowing Grand Prix circuit silhouette with a live racing-line beacon
 * 3. Subtle cursor-reactive pit-wall radial telemetry glow
 *
 * Automatically pauses canvas motion when `prefers-reduced-motion` is enabled.
 */
export function DynamicF1Background() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let animationFrameId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const createStreak = (randomX = false): SpeedStreak => {
      const isRed = Math.random() < 0.42;
      return {
        x: randomX ? Math.random() * width : -Math.random() * 260 - 60,
        y: Math.random() * height,
        length: 70 + Math.random() * 210,
        speed: isRed ? 2.6 + Math.random() * 3.4 : 1.2 + Math.random() * 2.1,
        opacity: isRed ? 0.14 + Math.random() * 0.22 : 0.04 + Math.random() * 0.09,
        isRed,
        width: isRed ? 1.4 : 1,
      };
    };

    const streakCount = Math.min(38, Math.max(18, Math.floor(width / 42)));
    const streaks: SpeedStreak[] = Array.from({ length: streakCount }, () =>
      createStreak(true)
    );

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handlePointerMove = (e: MouseEvent) => {
      if (!glowRef.current || prefersReducedMotion) return;
      const xPct = (e.clientX / Math.max(1, width)) * 100;
      const yPct = (e.clientY / Math.max(1, height)) * 100;
      glowRef.current.style.background = `radial-gradient(650px circle at ${xPct}% ${yPct}%, rgba(225, 6, 0, 0.11), transparent 55%)`;
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handlePointerMove, { passive: true });

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < streaks.length; i += 1) {
        const s = streaks[i];
        const grad = ctx.createLinearGradient(s.x, s.y, s.x + s.length, s.y);
        if (s.isRed) {
          grad.addColorStop(0, "rgba(225, 6, 0, 0)");
          grad.addColorStop(0.7, `rgba(225, 6, 0, ${s.opacity * 0.65})`);
          grad.addColorStop(1, `rgba(255, 72, 62, ${s.opacity})`);
        } else {
          grad.addColorStop(0, "rgba(255, 255, 255, 0)");
          grad.addColorStop(1, `rgba(180, 198, 230, ${s.opacity})`);
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        // Slight aerodynamic upward rake
        ctx.lineTo(s.x + s.length, s.y - s.length * 0.04);
        ctx.stroke();

        // Bright telemetry tip on F1 red slipstream lines
        if (s.isRed) {
          ctx.fillStyle = `rgba(255, 85, 74, ${Math.min(0.6, s.opacity * 1.9)})`;
          ctx.beginPath();
          ctx.arc(s.x + s.length, s.y - s.length * 0.04, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }

        if (!prefersReducedMotion) {
          s.x += s.speed;
          s.y -= s.speed * 0.04;
          if (s.x - s.length > width || s.y < -40) {
            streaks[i] = createStreak(false);
          }
        }
      }

      if (!prefersReducedMotion) {
        animationFrameId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handlePointerMove);
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Ambient pulsing racing spotlights */}
      <div className="f1-ambient-orb-red absolute -left-32 -top-32 h-[520px] w-[520px] rounded-full bg-[#e10600]/15 blur-[130px]" />
      <div className="f1-ambient-orb-blue absolute -bottom-40 -right-24 h-[520px] w-[520px] rounded-full bg-sky-500/10 blur-[140px]" />

      {/* Cursor-reactive pit-wall telemetry glow */}
      <div
        ref={glowRef}
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            "radial-gradient(650px circle at 50% 25%, rgba(225, 6, 0, 0.09), transparent 55%)",
        }}
      />

      {/* Sweeping F1 circuit silhouette with animated racing-line pulse */}
      <svg
        viewBox="0 0 1200 700"
        className="absolute left-1/2 top-1/2 h-[125%] w-[125%] -translate-x-1/2 -translate-y-1/2 opacity-[0.16]"
        fill="none"
      >
        <defs>
          <linearGradient id="f1TrackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e10600" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#3671c6" stopOpacity="0.6" />
          </linearGradient>
        </defs>

        {/* Outer circuit boundary */}
        <path
          id="f1-circuit-loop"
          d="M 180 470 C 120 430, 120 310, 210 250 L 420 140 C 510 95, 620 130, 670 205 C 710 265, 795 260, 845 195 C 905 115, 1040 130, 1075 230 C 1105 315, 1020 390, 930 395 L 785 402 C 705 406, 680 485, 750 530 C 820 575, 770 630, 665 605 L 430 545 C 340 520, 240 510, 180 470 Z"
          stroke="url(#f1TrackGrad)"
          strokeWidth="2.2"
        />

        {/* Animated racing-line telemetry pulse */}
        <path
          d="M 180 470 C 120 430, 120 310, 210 250 L 420 140 C 510 95, 620 130, 670 205 C 710 265, 795 260, 845 195 C 905 115, 1040 130, 1075 230 C 1105 315, 1020 390, 930 395 L 785 402 C 705 406, 680 485, 750 530 C 820 575, 770 630, 665 605 L 430 545 C 340 520, 240 510, 180 470 Z"
          stroke="#e10600"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="110 2400"
          className="f1-track-pulse"
        />

        {/* Checkered / Apex sector markers */}
        <circle cx="420" cy="140" r="4" fill="#e10600" opacity="0.65" />
        <circle cx="845" cy="195" r="4" fill="#ffffff" opacity="0.45" />
        <circle cx="750" cy="530" r="4" fill="#3671c6" opacity="0.55" />
      </svg>

      {/* Subtle diagonal carbon fiber / kerb speed accent in bottom-left */}
      <div className="f1-stripe-border absolute -bottom-8 -left-8 h-32 w-72 rotate-12 opacity-[0.06]" />

      {/* High-speed aerodynamic slipstream canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
