'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../three/webglSupport';

const DEFAULT_LABEL = 'EXPLORE';

export default function CinematicCursor() {
  const reducedMotion = usePrefersReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(false);
  const [label, setLabel] = useState(DEFAULT_LABEL);
  const cursorRef = useRef<HTMLDivElement>(null);
  const pathId = useId();

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const finePointer = window.matchMedia('(pointer: fine)');
    const noTouch = !('ontouchstart' in window && navigator.maxTouchPoints > 0 && !finePointer.matches);
    const updateEnabled = () => setEnabled(finePointer.matches && noTouch && !reducedMotion);
    updateEnabled();
    finePointer.addEventListener('change', updateEnabled);
    return () => finePointer.removeEventListener('change', updateEnabled);
  }, [reducedMotion]);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let targetX = -120;
    let targetY = -120;
    let currentX = -120;
    let currentY = -120;
    let activeMagnetic: HTMLElement | null = null;

    const resetMagnetic = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.transform = '';
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.2;
      currentY += (targetY - currentY) * 0.2;
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      setVisible(true);

      const target = e.target as HTMLElement | null;
      const tagged = target?.closest<HTMLElement>('[data-cursor]');
      const interactive = target?.closest<HTMLElement>('a, button, [role="button"]');
      const nextLabel = tagged?.dataset.cursor || (interactive ? 'ENTER SYSTEM' : DEFAULT_LABEL);
      setLabel((prev) => (prev === nextLabel ? prev : nextLabel));
      setActive(Boolean(interactive || tagged?.dataset.cursorActive === 'true'));

      const magnetic = target?.closest<HTMLElement>('[data-magnetic]');
      if (activeMagnetic && activeMagnetic !== magnetic) {
        resetMagnetic(activeMagnetic);
        activeMagnetic = null;
      }
      if (magnetic) {
        activeMagnetic = magnetic;
        const rect = magnetic.getBoundingClientRect();
        const relX = (e.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 1);
        const relY = (e.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height, 1);
        magnetic.style.transform = `translate3d(${(relX * 7).toFixed(2)}px, ${(relY * 5).toFixed(2)}px, 0)`;
      }
    };

    const onLeaveWindow = () => {
      setVisible(false);
      resetMagnetic(activeMagnetic);
      activeMagnetic = null;
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeaveWindow);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeaveWindow);
      resetMagnetic(activeMagnetic);
    };
  }, [enabled]);

  if (!enabled) return null;

  const ringText = `${label} · ${label} · `;

  return (
    <div
      ref={cursorRef}
      className="cinematic-cursor"
      aria-hidden="true"
      style={{ opacity: visible ? 1 : 0 }}
    >
      <div className={`cursor-ring-wrap${active ? ' active' : ''}`}>
        <svg className="cursor-svg" viewBox="0 0 100 100">
          <defs>
            <path
              id={pathId}
              d="M 50, 50 m -38, 0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"
            />
          </defs>
          <circle
            cx="50"
            cy="50"
            r="26"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="0.7"
          />
          <text
            fill="rgba(255,255,255,0.82)"
            fontSize="7.4"
            fontFamily="var(--font-mono), monospace"
            letterSpacing="2.4"
          >
            <textPath href={`#${pathId}`}>{ringText}</textPath>
          </text>
        </svg>
        <div className="cursor-dot" />
      </div>
    </div>
  );
}
