import React from 'react';
import ReactSkeleton, { SkeletonTheme } from 'react-loading-skeleton';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  circle?: boolean;
  count?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function SkeletonWrapper({ children }: { children: React.ReactNode }) {
  return (
    <SkeletonTheme
      baseColor="#f1f5f9"
      highlightColor="#e2e8f0"
      duration={1.5}
      borderRadius="10px"
    >
      {children}
    </SkeletonTheme>
  );
}

export function Skeleton({
  width,
  height = '1rem',
  borderRadius = '8px',
  circle = false,
  count = 1,
  className = '',
  style = {},
}: SkeletonProps) {
  return (
    <SkeletonWrapper>
      <ReactSkeleton
        width={width}
        height={height}
        borderRadius={borderRadius}
        circle={circle}
        count={count}
        className={className}
        style={style}
      />
    </SkeletonWrapper>
  );
}

// ── Metric Stat Card Skeleton ────────────────────────────────────────────────
export function SkeletonStatCard() {
  return (
    <div className="saas-card" style={{ padding: '1.125rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        <Skeleton width="38px" height="38px" borderRadius="10px" />
        <Skeleton width="90px" height="14px" />
      </div>
      <Skeleton width="65px" height="28px" borderRadius="6px" />
      <Skeleton width="80px" height="12px" />
    </div>
  );
}

// ── 7 Metric Grid Skeleton ────────────────────────────────────────────────────
export function SkeletonMetricGrid({ count = 7 }: { count?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${count}, 1fr)`, gap: '1rem' }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonStatCard key={i} />
      ))}
    </div>
  );
}

// ── Chart Card Skeleton ───────────────────────────────────────────────────────
export function SkeletonChartCard({ height = '320px' }: { height?: string }) {
  return (
    <div className="saas-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', height }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', width: '60%' }}>
          <Skeleton width="160px" height="20px" />
          <Skeleton width="240px" height="12px" />
        </div>
        <Skeleton width="120px" height="30px" borderRadius="8px" />
      </div>
      <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: '0.75rem', padding: '1rem 0' }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'flex-end' }}>
            <Skeleton
              width="100%"
              height={`${Math.max(25, (i * 27) % 85 + 20)}%`}
              borderRadius="6px"
            />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <Skeleton width="120px" height="12px" />
        <Skeleton width="90px" height="12px" />
      </div>
    </div>
  );
}

// ── Table Skeleton ────────────────────────────────────────────────────────────
export function SkeletonTable({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="saas-card" style={{ padding: '1.25rem', overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <Skeleton width="180px" height="22px" />
        <Skeleton width="90px" height="22px" borderRadius="6px" />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '1rem', alignItems: 'center' }}>
            {Array.from({ length: cols }).map((_, c) => (
              <Skeleton key={c} width={c === 0 ? '80%' : '65%'} height="18px" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Live Worker Card Skeleton ─────────────────────────────────────────────────
export function SkeletonLiveBoardCard() {
  return (
    <div className="saas-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Skeleton width="44px" height="44px" borderRadius="50%" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '120px' }}>
            <Skeleton width="100%" height="16px" />
            <Skeleton width="60%" height="12px" />
          </div>
        </div>
        <Skeleton width="70px" height="24px" borderRadius="6px" />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <Skeleton width="90%" height="14px" />
        <Skeleton width="100%" height="8px" borderRadius="999px" />
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
        <Skeleton width="50%" height="32px" borderRadius="8px" />
        <Skeleton width="50%" height="32px" borderRadius="8px" />
      </div>
    </div>
  );
}

// ── Native EXE Desktop Agent Skeleton ─────────────────────────────────────────
export function SkeletonAgentApp() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Header bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Skeleton width="44px" height="44px" borderRadius="12px" />
          <div>
            <Skeleton width="140px" height="18px" />
            <Skeleton width="90px" height="12px" style={{ marginTop: '4px' }} />
          </div>
        </div>
        <Skeleton width="110px" height="32px" borderRadius="10px" />
      </div>

      {/* Main Timer Display Card */}
      <div className="saas-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
        <Skeleton width="180px" height="48px" borderRadius="12px" />
        <Skeleton width="120px" height="16px" />
        <div style={{ display: 'flex', gap: '1rem', width: '100%', maxWidth: '320px', marginTop: '0.5rem' }}>
          <Skeleton width="50%" height="40px" borderRadius="10px" />
          <Skeleton width="50%" height="40px" borderRadius="10px" />
        </div>
      </div>

      {/* Current Task Details */}
      <div className="saas-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Skeleton width="150px" height="20px" />
        <Skeleton width="90%" height="16px" />
        <Skeleton width="100%" height="8px" borderRadius="999px" />
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <Skeleton width="100px" height="14px" />
          <Skeleton width="80px" height="14px" />
        </div>
      </div>
    </div>
  );
}

export default Skeleton;
