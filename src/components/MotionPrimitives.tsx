"use client";

import { ReactNode } from "react";
import { motion, MotionConfig } from "framer-motion";

const MOTORSPORT_EASE = [0.16, 1, 0.3, 1] as const;

export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

interface CockpitRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Smooth viewport entrance reveal tuned for cockpit HUD panels.
 */
export function CockpitReveal({
  children,
  className = "",
  delay = 0,
}: CockpitRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.45, delay, ease: MOTORSPORT_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface HudCardProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Interactive frosted glass HUD card with subtle entrance and lift micro-interaction.
 */
export function HudCard({ children, className = "", delay = 0 }: HudCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.35, delay, ease: MOTORSPORT_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
