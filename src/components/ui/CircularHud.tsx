'use client';

import { useMemo } from 'react';

interface CircularHudProps {
  variant?: 'hero' | 'auth' | 'compact';
  phaseLabel?: string;
  telemetryRight?: string;
  className?: string;
}

export default function CircularHud({
  variant = 'hero',
  phaseLabel = 'HM-OS // AUTONOMOUS ORCHESTRATION',
  telemetryRight = 'ORBITAL CORE // SYNC',
  className = '',
}: CircularHudProps) {
  const size = variant === 'hero' ? 680 : variant === 'auth' ? 460 : 180;
  const ticks = useMemo(() => {
    const list: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = [];
    const count = variant === 'compact' ? 24 : 72;
    const cx = 300;
    const cy = 300;
    const outer = 248;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const major = i % (variant === 'compact' ? 6 : 9) === 0;
      const inner = outer - (major ? 14 : 6);
      list.push({
        x1: Number((cx + Math.cos(angle) * inner).toFixed(2)),
        y1: Number((cy + Math.sin(angle) * inner).toFixed(2)),
        x2: Number((cx + Math.cos(angle) * outer).toFixed(2)),
        y2: Number((cy + Math.sin(angle) * outer).toFixed(2)),
        major,
      });
    }
    return list;
  }, [variant]);

  return (
    <div
      className={`hud-frame ${variant} ${className}`.trim()}
      aria-hidden="true"
      style={{
        width: variant === 'hero' ? 'min(88vw, 680px)' : variant === 'auth' ? 'min(86%, 460px)' : `${size}px`,
        height: variant === 'hero' ? 'min(88vw, 680px)' : variant === 'auth' ? 'min(86%, 460px)' : `${size}px`,
      }}
    >
      <svg viewBox="0 0 600 600" className="hud-svg">
        {/* Outer segmented measurement ring */}
        <circle
          cx="300"
          cy="300"
          r="278"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="68 24 14 24"
          className="hud-spin-slow"
        />

        {/* Dotted orbital track */}
        <circle
          cx="300"
          cy="300"
          r="258"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1"
          strokeDasharray="2 9"
          className="hud-spin-reverse"
        />

        {/* Radial measurement ticks */}
        <g>
          {ticks.map((t, idx) => (
            <line
              key={idx}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.18)'}
              strokeWidth={t.major ? '1.3' : '0.8'}
            />
          ))}
        </g>

        {/* Inner segmented scientific arcs */}
        <circle
          cx="300"
          cy="300"
          r="212"
          fill="none"
          stroke="rgba(184,184,184,0.22)"
          strokeWidth="1.2"
          strokeDasharray="110 50 32 50"
          className="hud-spin-slow"
        />

        {/* Equatorial compass markers */}
        <g stroke="rgba(255,255,255,0.34)" strokeWidth="1">
          <line x1="300" y1="8" x2="300" y2="28" />
          <line x1="300" y1="572" x2="300" y2="592" />
          <line x1="8" y1="300" x2="28" y2="300" />
          <line x1="572" y1="300" x2="592" y2="300" />
        </g>

        {/* Orbital satellite markers */}
        <g className="hud-spin-reverse">
          <circle cx="300" cy="42" r="3" fill="#ffffff" />
          <circle cx="558" cy="300" r="2.5" fill="rgba(255,255,255,0.6)" />
          <circle cx="300" cy="558" r="2" fill="rgba(255,255,255,0.4)" />
        </g>

        {variant === 'hero' && (
          <g fill="rgba(232,232,232,0.52)" fontFamily="var(--font-mono), monospace" fontSize="9.5" letterSpacing="2.2">
            <text x="58" y="34">{phaseLabel}</text>
            <text x="542" y="576" textAnchor="end">{telemetryRight}</text>
          </g>
        )}
      </svg>
    </div>
  );
}
