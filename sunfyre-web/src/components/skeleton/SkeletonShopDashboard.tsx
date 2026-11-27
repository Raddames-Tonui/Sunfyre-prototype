import React from "react";
import Skeleton from "./Skeleton";

/**
 * Loading state that mirrors the shop dashboard: 4 cue tiles, a tall sales card
 * on the left, an orders list and two promos on the right.
 * Uses the same .dash-* classes as the real page, so there is no layout jump.
 * Put this file next to SkeletonLayouts.tsx (or paste the export into it).
 */
export const SkeletonShopDashboard: React.FC = () => (
  <div className="dash" role="status" aria-label="Loading dashboard" aria-busy="true">
    <Skeleton height={26} width={220} />

    <div className="dash-cues">
      {Array.from({ length: 4 }).map((_, i) => (
        <div className="skel-card" key={i} style={{ minHeight: 112 }}>
          <Skeleton height={28} width={56} />
          <Skeleton height={12} width="60%" />
          <Skeleton height={12} width="45%" />
        </div>
      ))}
    </div>

    <div className="dash-grid">
      <div className="dash-card" style={{ gridColumn: "span 5" }}>
        <div className="dash-card-head">
          <Skeleton height={16} width={110} />
          <Skeleton height={14} width={90} />
        </div>
        <div className="dash-card-body">
          <div className="dash-skel-center">
            <Skeleton radius="full" width={220} height={220} />
          </div>
          <div className="dash-stats">
            {Array.from({ length: 3 }).map((_, i) => (
              <div className="dash-skel-stack" key={i}>
                <Skeleton height={24} width={64} />
                <Skeleton height={12} width={48} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="dash-right" style={{ gridColumn: "span 7" }}>
        <div className="dash-card" style={{ gridColumn: "span 7" }}>
          <div className="dash-card-head">
            <Skeleton height={16} width={100} />
            <Skeleton height={14} width={60} />
          </div>
          <div className="dash-card-body">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="dash-skel-row" key={i}>
                <Skeleton radius="md" width={40} height={40} />
                <div className="dash-skel-stack">
                  <Skeleton height={12} width="55%" />
                  <Skeleton height={10} width="35%" />
                </div>
                <Skeleton height={32} radius="full" />
              </div>
            ))}
          </div>
        </div>
        <div className="skel-card" style={{ gridColumn: "span 3", minHeight: 150 }}>
          <Skeleton height={28} width="50%" />
          <Skeleton height={12} width="70%" />
        </div>
        <div className="skel-card" style={{ gridColumn: "span 4", minHeight: 150 }}>
          <Skeleton height={18} width="40%" />
          <Skeleton height={12} width="80%" />
        </div>
      </div>
    </div>
  </div>
);

export default SkeletonShopDashboard;
