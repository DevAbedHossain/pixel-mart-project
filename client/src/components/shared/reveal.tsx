"use client";

import { motion } from "motion/react";

/**
 * Fades and slides content up when it enters the viewport (once).
 * The starting state is the same on server and client (no hydration mismatch);
 * <MotionConfig reducedMotion="user"> in Providers drops the slide for reduced-motion users.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}
