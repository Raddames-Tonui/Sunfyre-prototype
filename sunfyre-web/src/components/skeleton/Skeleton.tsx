import React from "react";
import "@components/skeleton/skeleton.css";

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  radius?: "sm" | "md" | "lg" | "full";
  className?: string;
  style?: React.CSSProperties;
}

const Skeleton: React.FC<SkeletonProps> = ({ width = "100%", height = "1rem", radius = "sm", className = "", style }) => (
  <span
    className={`skeleton skeleton-radius-${radius} ${className}`}
    style={{ width, height, ...style }}
    aria-hidden="true"
  />
);

export default Skeleton;
