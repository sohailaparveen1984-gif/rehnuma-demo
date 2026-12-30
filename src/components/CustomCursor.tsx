import { useEffect, useRef } from 'react';

export function CustomCursor() {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const rippleHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const rippleHost = rippleHostRef.current;
    const spawnTouchRipple = (clientX: number, clientY: number) => {
      if (!rippleHost) return;
      const el = document.createElement('span');
      el.className = 'touch-ripple';
      el.style.left = `${clientX}px`;
      el.style.top = `${clientY}px`;
      rippleHost.appendChild(el);
      window.setTimeout(() => el.remove(), 650);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        spawnTouchRipple(e.clientX, e.clientY);
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!finePointer) {
      return () => {
        window.removeEventListener('pointerdown', onPointerDown);
      };
    }

    document.body.classList.add('custom-cursor-active');

    const ring = ringRef.current;
    const dot = dotRef.current;
    if (!ring || !dot) {
      return () => {
        window.removeEventListener('pointerdown', onPointerDown);
        document.body.classList.remove('custom-cursor-active');
      };
    }

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let hoverState: 'default' | 'action' | 'card' = 'default';
    let visible = false;
    let rafId = 0;

    const updateHoverState = (target: EventTarget | null) => {
      if (!(target instanceof Element)) {
        hoverState = 'default';
        return;
      }
      if (target.closest('a, button, input, select, textarea, [role="button"], label')) {
        hoverState = 'action';
      } else if (target.closest('[data-tilt-card]')) {
        hoverState = 'card';
      } else {
        hoverState = 'default';
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      visible = true;
      updateHoverState(e.target);
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      dot.style.opacity = hoverState === 'action' ? '0.95' : '0.8';
    };

    const onLeave = () => {
      visible = false;
      ring.style.opacity = '0';
      dot.style.opacity = '0';
    };

    const loop = () => {
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;

      if (visible) {
        const scale = hoverState === 'action' ? 1.55 : hoverState === 'card' ? 1.3 : 1;
        ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${scale})`;
        ring.style.opacity = '1';
        ring.style.borderColor =
          hoverState === 'action'
            ? 'rgba(183, 131, 139, 0.92)'
            : hoverState === 'card'
              ? 'rgba(183, 131, 139, 0.85)'
              : 'rgba(255, 255, 255, 0.45)';
        ring.style.backgroundColor =
          hoverState === 'action' ? 'rgba(183, 131, 139, 0.12)' : 'transparent';
      }
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      document.body.classList.remove('custom-cursor-active');
    };
  }, []);

  return (
    <>
      <div
        ref={rippleHostRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[92] overflow-hidden"
      />
      <div
        ref={ringRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[90] hidden h-9 w-9 rounded-full border border-[rgba(255,255,255,0.45)] opacity-0 transition-[border-color,background-color,opacity] duration-200 md:block"
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[91] hidden h-1.5 w-1.5 rounded-full bg-[#B7838B] opacity-0 transition-opacity duration-200 md:block"
      />
    </>
  );
}
