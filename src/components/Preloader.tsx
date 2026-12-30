import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';

const GREETING_WORDS = [
  'Hello',
  'Bonjour',
  'Ciao',
  'Olà',
  'やあ',
  'Hallå',
  'Guten tag',
  'হ্যালো',
] as const;

const CURVE_EASE = [0.76, 0, 0.24, 1] as const;

const textVariants: Variants = {
  initial: {
    opacity: 0,
    y: 8,
  },
  enter: {
    opacity: 0.92,
    y: 0,
    transition: { duration: 0.45, delay: 0.05, ease: CURVE_EASE },
  },
  exit: {
    opacity: 0,
    y: -18,
    transition: { duration: 0.45, ease: CURVE_EASE },
  },
};

export interface PreloaderProps {
  onComplete?: () => void;
}

export function Preloader({ onComplete }: PreloaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [dimension, setDimension] = useState(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 0, height: 0 }
  );

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const finishedRef = useRef(false);

  const finishOnce = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCompleteRef.current?.();
  };

  // Keep SVG curve dimensions synced with viewport size and lock page scroll.
  useEffect(() => {
    const updateDimension = () => {
      setDimension({ width: window.innerWidth, height: window.innerHeight });
    };
    updateDimension();
    window.addEventListener('resize', updateDimension);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsExiting(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('resize', updateDimension);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Advance greeting words, then trigger exit.
  useEffect(() => {
    if (isExiting) return;

    if (prefersReducedMotion) {
      const timer = window.setTimeout(() => {
        setIsExiting(true);
      }, 450);
      return () => window.clearTimeout(timer);
    }

    if (index === GREETING_WORDS.length - 1) {
      const timer = window.setTimeout(() => {
        setIsExiting(true);
      }, 750);
      return () => window.clearTimeout(timer);
    }

    const delay = index === 0 ? 1000 : 150;
    const timer = window.setTimeout(() => {
      setIndex((prev) => Math.min(prev + 1, GREETING_WORDS.length - 1));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [index, isExiting, prefersReducedMotion]);

  // Call onComplete after exit animation completes.
  useEffect(() => {
    if (!isExiting) return;
    const exitDuration = prefersReducedMotion ? 280 : 1050;
    const timer = window.setTimeout(finishOnce, exitDuration);
    return () => window.clearTimeout(timer);
  }, [isExiting, prefersReducedMotion]);

  const curveDepth = 300;
  const initialPath = `M0 0 L${dimension.width} 0 L${dimension.width} ${dimension.height} Q${dimension.width / 2} ${dimension.height + curveDepth} 0 ${dimension.height} L0 0`;
  const targetPath = `M0 0 L${dimension.width} 0 L${dimension.width} ${dimension.height} Q${dimension.width / 2} ${dimension.height} 0 ${dimension.height} L0 0`;

  const containerVariants: Variants = prefersReducedMotion
    ? {
        initial: { opacity: 1 },
        exit: { opacity: 0, transition: { duration: 0.25 } },
      }
    : {
        initial: { y: 0 },
        exit: {
          y: '-100vh',
          transition: { duration: 0.8, ease: CURVE_EASE, delay: 0.2 },
        },
      };

  const curveVariants: Variants = {
    initial: {
      d: initialPath,
      transition: { duration: 0.7, ease: CURVE_EASE },
    },
    exit: {
      d: targetPath,
      transition: { duration: 0.7, ease: CURVE_EASE, delay: 0.3 },
    },
  };

  return (
    <motion.div
      data-testid="preloader"
      role="status"
      aria-live="polite"
      aria-label="Loading Rehnuma Cosmos Hospital"
      variants={containerVariants}
      initial="initial"
      animate={isExiting ? 'exit' : 'initial'}
      className={`fixed inset-0 z-[999] flex h-screen w-screen items-center justify-center ${
        dimension.width > 0 ? 'bg-transparent' : 'bg-[#0B0B0D]'
      } ${isExiting ? 'pointer-events-none' : 'pointer-events-auto'}`}
    >
      {dimension.width > 0 && (
        <>
          <motion.p
            variants={textVariants}
            initial="initial"
            animate={isExiting ? 'exit' : 'enter'}
            className="absolute z-10 flex items-center text-4xl font-medium tracking-tight text-[#FFFFFF] md:text-5xl lg:text-6xl"
          >
            <span
              aria-hidden="true"
              className="mr-3 block h-2.5 w-2.5 rounded-full bg-[#B7838B]"
            />
            {GREETING_WORDS[index]}
          </motion.p>

          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 h-[calc(100%+300px)] w-full"
          >
            <motion.path
              variants={curveVariants}
              initial="initial"
              animate={isExiting ? 'exit' : 'initial'}
              fill="#0B0B0D"
            />
          </svg>
        </>
      )}
    </motion.div>
  );
}

export default Preloader;
