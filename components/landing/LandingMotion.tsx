import React, { useRef, useState } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useReducedMotion,
  type Variants,
} from 'motion/react';

export const ScrollProgressBar: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });

  if (shouldReduce) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2.5px] bg-ink origin-left z-[60] pointer-events-none"
    />
  );
};

interface ScrollRevealProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  hoverLift?: boolean;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  delay = 0,
  className = '',
  hoverLift = false,
}) => {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={hoverLift ? { y: -5 } : undefined}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.56, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* Stagger Reveal Container & Item — cards rise smoothly one after another from bottom to top */
const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.04,
    },
  },
};

const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 34, scale: 0.975 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.58,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

interface StaggerGridProps {
  children: React.ReactNode;
  className?: string;
}

export const StaggerGrid: React.FC<StaggerGridProps> = ({ children, className = '' }) => {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
  hoverLift?: boolean;
}

export const StaggerItem: React.FC<StaggerItemProps> = ({
  children,
  className = '',
  hoverLift = false,
}) => {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={staggerItemVariants}
      whileHover={hoverLift ? { y: -6 } : undefined}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* Differential Scroll-Linked Parallax Layer — cards move subtly faster or slower with scroll */
export type ParallaxSpeed = 'slow' | 'medium' | 'fast' | 'reverse';

const PARALLAX_RANGES: Record<ParallaxSpeed, [number, number]> = {
  slow: [18, -14],
  medium: [36, -28],
  fast: [54, -44],
  reverse: [-14, 18],
};

interface ScrollParallaxCardProps {
  children: React.ReactNode;
  speed?: ParallaxSpeed;
  containerRef?: React.RefObject<HTMLElement | null> | null;
  className?: string;
  hoverLift?: boolean;
}

export const ScrollParallaxCard: React.FC<ScrollParallaxCardProps> = ({
  children,
  speed = 'medium',
  containerRef,
  className = '',
  hoverLift = false,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    ...(containerRef ? { container: containerRef } : {}),
    offset: ['start end', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  const [fromY, toY] = PARALLAX_RANGES[speed];
  const y = useTransform(smoothProgress, [0, 1], shouldReduce ? [0, 0] : [fromY, toY]);

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      ref={ref}
      style={{ y }}
      whileHover={hoverLift ? { y: -5 } : undefined}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* Interactive Cursor Spotlight Glow Surface (GPU-composited radial sheen, respects reduced motion) */
interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  dark?: boolean;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  dark = false,
}) => {
  const shouldReduce = useReducedMotion();
  const [coords, setCoords] = useState({ x: 0, y: 0, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduce) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    if (shouldReduce) return;
    setCoords((prev) => ({ ...prev, active: false }));
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden ${className}`}
    >
      {!shouldReduce && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: coords.active ? 1 : 0,
            background: dark
              ? `radial-gradient(420px circle at ${coords.x}px ${coords.y}px, rgba(255,255,255,0.09), transparent 65%)`
              : `radial-gradient(380px circle at ${coords.x}px ${coords.y}px, rgba(9,9,11,0.05), transparent 65%)`,
          }}
        />
      )}
      {children}
    </div>
  );
};

interface ScrollWordRevealProps {
  text: string;
  className?: string;
}

export const ScrollWordReveal: React.FC<ScrollWordRevealProps> = ({ text, className = '' }) => {
  const containerRef = useRef<HTMLParagraphElement>(null);
  const shouldReduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.88', 'end 0.42'],
  });

  const words = text.split(' ');

  if (shouldReduce) {
    return <p className={className}>{text}</p>;
  }

  return (
    <p ref={containerRef} className={className}>
      {words.map((word, idx) => {
        const start = idx / words.length;
        const end = Math.min(1, start + 1 / words.length);
        return (
          <WordToken
            key={`${word}-${idx}`}
            word={word}
            progress={scrollYProgress}
            range={[start, end]}
          />
        );
      })}
    </p>
  );
};

const WordToken: React.FC<{
  word: string;
  progress: ReturnType<typeof useScroll>['scrollYProgress'];
  range: [number, number];
}> = ({ word, progress, range }) => {
  const opacity = useTransform(progress, range, [0.22, 1]);
  const y = useTransform(progress, range, [8, 0]);
  return (
    <motion.span style={{ opacity, y }} className="inline-block mr-[0.26em]">
      {word}
    </motion.span>
  );
};
