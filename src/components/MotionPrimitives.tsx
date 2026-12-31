import {
  CSSProperties,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Building2 } from 'lucide-react';

interface WordRevealProps {
  text: string;
  className?: string;
  delayStartMs?: number;
  staggerMs?: number;
}

export function WordReveal({
  text,
  className = '',
  delayStartMs = 80,
  staggerMs = 65,
}: WordRevealProps) {
  const words = text.split(' ');
  return (
    <span className={className}>
      {words.map((word, index) => (
        <span
          key={`${word}-${index}`}
          className="word-reveal mr-[0.26em] last:mr-0"
          style={{
            animationDelay: `${delayStartMs + index * staggerMs}ms`,
          }}
        >
          {word}
        </span>
      ))}
    </span>
  );
}

type RevealDirection = 'up' | 'left' | 'right' | 'scale';

interface ScrollRevealProps {
  children: ReactNode;
  direction?: RevealDirection;
  delayMs?: number;
  className?: string;
}

export function ScrollReveal({
  children,
  direction = 'up',
  delayMs = 0,
  className = '',
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    return !('IntersectionObserver' in window);
  });

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(node);

    // Safety fallback so content never remains hidden
    const timer = window.setTimeout(() => setVisible(true), 900);

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [visible]);

  const hiddenTransform: Record<RevealDirection, string> = {
    up: 'translate3d(0, 22px, 0)',
    left: 'translate3d(-24px, 0, 0)',
    right: 'translate3d(24px, 0, 0)',
    scale: 'scale(0.96)',
  };

  const style: CSSProperties = {
    opacity: visible ? 1 : 0,
    transform: visible ? 'translate3d(0, 0, 0) scale(1)' : hiddenTransform[direction],
    transition: `opacity 0.65s cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms, transform 0.65s cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`,
  };

  return (
    <div ref={ref} style={style} className={className}>
      {children}
    </div>
  );
}

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}

export function TiltCard({
  children,
  className = '',
  maxTilt = 6,
}: TiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);

  const applyTilt = (clientX: number, clientY: number, scaleFactor = 1) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    const rotateY = (x - 0.5) * maxTilt * 2 * scaleFactor;
    const rotateX = (0.5 - y) * maxTilt * 2 * scaleFactor;

    card.style.transform = `perspective(950px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-3px)`;
    if (sheenRef.current) {
      sheenRef.current.style.opacity = '1';
      sheenRef.current.style.background = `radial-gradient(360px circle at ${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%, rgba(196, 228, 236, 0.35), rgba(72, 159, 181, 0.06) 45%, transparent 72%)`;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    applyTilt(e.clientX, e.clientY, e.pointerType === 'touch' ? 0.75 : 1);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    applyTilt(e.clientX, e.clientY, e.pointerType === 'touch' ? 0.85 : 1);
  };

  const handlePointerReset = () => {
    const card = cardRef.current;
    if (card) {
      card.style.transform = 'perspective(950px) rotateX(0deg) rotateY(0deg) translateY(0px)';
    }
    if (sheenRef.current) {
      sheenRef.current.style.opacity = '0';
    }
  };

  return (
    <div
      ref={cardRef}
      data-tilt-card="true"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerReset}
      onPointerCancel={handlePointerReset}
      onPointerLeave={handlePointerReset}
      className={`relative touch-pan-y overflow-hidden transition-[transform,border-color,background-color] duration-200 ease-out will-change-transform ${className}`}
    >
      <div
        ref={sheenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

interface CountUpProps {
  value: number;
  decimals?: number;
  suffix?: string;
  durationMs?: number;
  className?: string;
}

export function CountUp({
  value,
  decimals = 0,
  suffix = '',
  durationMs = 1100,
  className = '',
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState<string>(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return `${value.toFixed(decimals)}${suffix}`;
    }
    return `${(0).toFixed(decimals)}${suffix}`;
  });
  const startedRef = useRef(false);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplay(`${value.toFixed(decimals)}${suffix}`);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const run = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / durationMs));
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.max(0, value * eased);
        setDisplay(`${current.toFixed(decimals)}${suffix}`);
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          setDisplay(`${value.toFixed(decimals)}${suffix}`);
        }
      };
      requestAnimationFrame(tick);
    };

    if (!('IntersectionObserver' in window)) {
      run();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          run();
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(node);

    return () => observer.disconnect();
  }, [value, decimals, suffix, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {display}
    </span>
  );
}

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  label?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  label = 'Rehnuma Cosmos Hospital',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#E8F4F8] via-[#F0F7FA] to-[#C4E4EC] text-[#5A6B7C] ${className}`}
      >
        <Building2 className="h-8 w-8 text-[#489FB5]" strokeWidth={1.5} />
        <span className="text-xs font-medium tracking-wide">{label}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
