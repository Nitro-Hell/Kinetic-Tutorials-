'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface BlogArticleFadeInProps {
  articleKey: string | number;
  className?: string;
  children: React.ReactNode;
}

/**
 * Smooth fade-in wrapper for blog article content when switching between articles.
 * Uses compositor-only properties (opacity, transform, filter) and respects prefers-reduced-motion.
 */
export function BlogArticleFadeIn({
  articleKey,
  className = '',
  children,
}: BlogArticleFadeInProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <article className={className}>{children}</article>;
  }

  return (
    <motion.article
      key={articleKey}
      initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.article>
  );
}
