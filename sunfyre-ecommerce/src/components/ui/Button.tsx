import React from 'react';
import './Button.css';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary', size = 'md', loading, fullWidth, icon, iconRight,
  children, className = '', disabled, ...props
}) => (
  <button
    className={`btn btn--${variant} btn--${size} ${fullWidth ? 'btn--full' : ''} ${loading ? 'btn--loading' : ''} ${className}`}
    disabled={disabled || loading}
    {...props}
  >
    {loading && <span className="btn__spinner" />}
    {!loading && icon && <span className="btn__icon btn__icon--left">{icon}</span>}
    {children && <span className="btn__label">{children}</span>}
    {!loading && iconRight && <span className="btn__icon btn__icon--right">{iconRight}</span>}
  </button>
);
