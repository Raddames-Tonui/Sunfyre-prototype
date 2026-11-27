import React from 'react';
import './Badge.css';

interface BadgeProps {
  variant?: 'discount' | 'tag' | 'collect' | 'limited' | 'exclusive';
  children: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({ variant = 'tag', children }) => (
  <span className={`badge badge--${variant}`}>{children}</span>
);

export const DiscountBadge: React.FC<{ pct: number }> = ({ pct }) => (
  <span className="badge badge--discount">{pct}% OFF ONLINE</span>
);
