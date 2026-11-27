import React from "react";
import Skeleton from "./Skeleton";

/** Page title bar + card grid + carousel dots + one full-width card. */
export const SkeletonProductPage: React.FC<{ cardCount?: number }> = ({ cardCount = 3 }) => (
  <div role="status" aria-label="Loading content" aria-busy="true">
    <Skeleton className="skel-page-header" height={40} radius="md" />

    <div className="skel-card-grid">
      {Array.from({ length: cardCount }).map((_, i) => (
        <div className="skel-card" key={i}>
          <Skeleton height={14} width="70%" />
          <Skeleton height={12} width="50%" />
        </div>
      ))}
    </div>

    <div className="skel-dots" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, i) => (
        <span className="skel-dot" key={i} />
      ))}
    </div>

    <div className="skel-full-card" style={{ marginTop: "1.5rem" }}>
      <Skeleton height={14} width="40%" />
      <Skeleton height={12} width="60%" />
    </div>
  </div>
);

export const SkeletonTextAndCards: React.FC<{ cardCount?: number }> = ({ cardCount = 2 }) => (
  <div role="status" aria-label="Loading content" aria-busy="true">
    <Skeleton height={28} width={140} style={{ marginBottom: "1.5rem" }} />
    <div className="skel-text-block">
      <Skeleton height={20} width={200} />
      <Skeleton height={14} width="60%" />
    </div>
    <div className="skel-card-grid" style={{ gridTemplateColumns: `repeat(${cardCount}, 1fr)` }}>
      {Array.from({ length: cardCount }).map((_, i) => (
        <div className="skel-card" key={i} style={{ minHeight: 140 }} />
      ))}
    </div>
  </div>
);

export const SkeletonList: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div role="status" aria-label="Loading list" aria-busy="true" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="skel-row">
        <Skeleton radius="full" width={36} height={36} />
        <div className="skel-row-body">
          <Skeleton height={12} width="40%" />
          <Skeleton height={10} width="25%" />
        </div>
        <Skeleton height={12} width={60} />
      </div>
    ))}
  </div>
);

export const SkeletonDashboard: React.FC = () => (
  <div role="status" aria-label="Loading dashboard" aria-busy="true">
    <Skeleton height={26} width={220} style={{ marginBottom: "1.25rem" }} />
    <div className="skel-card-grid" style={{ gridTemplateColumns: "repeat(6, 1fr)" }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div className="skel-card" key={i} style={{ minHeight: 80, alignItems: "center" }}>
          <Skeleton radius="full" width={36} height={36} />
          <Skeleton height={10} width="80%" />
        </div>
      ))}
    </div>
    <Skeleton height={64} radius="md" style={{ marginBottom: "1.5rem" }} />
    <Skeleton height={18} width={140} style={{ marginBottom: "0.75rem" }} />
    <Skeleton height={150} radius="lg" style={{ maxWidth: 420 }} />
  </div>
);
