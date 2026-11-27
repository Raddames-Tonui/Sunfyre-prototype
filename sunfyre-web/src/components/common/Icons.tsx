import React from "react";

type IconProps = { size?: number; className?: string };

const base = (children: React.ReactNode, size = 20, className = "") => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const HomeIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><path d="M3 11.5 12 4l9 7.5" /><path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9" /></>, size, className);

export const CardIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></>, size, className);

export const TransactIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9h10M7 13h6M7 17h4" /></>, size, className);

export const BorrowIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><circle cx="12" cy="8" r="3" /><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" /></>, size, className);

export const SaveIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><circle cx="9" cy="15" r="3" /><circle cx="15" cy="9" r="3" /></>, size, className);

export const InsureIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z" />, size, className);

export const SettingsIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a7.97 7.97 0 0 0 0-6l1.6-1.4-2-3.4-2 .8a8 8 0 0 0-5.2-3L11.4 0H8.6L8.2 2a8 8 0 0 0-5.2 3l-2-.8-2 3.4L.6 9a7.97 7.97 0 0 0 0 6L-1 16.4l2 3.4 2-.8a8 8 0 0 0 5.2 3l.4 2h2.8l.4-2a8 8 0 0 0 5.2-3l2 .8 2-3.4Z" /></>, size, className);

export const GlobeIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></>, size, className);

export const LogoutIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></>, size, className);

export const BellIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" /><path d="M10 20a2 2 0 0 0 4 0" /></>, size, className);

export const HamburgerIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><path d="M4 7h16M4 12h16M4 17h16" /></>, size, className);

export const CloseIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><path d="M6 6l12 12M18 6L6 18" /></>, size, className);

export const EyeIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>, size, className);

export const EyeOffIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><path d="M3 3l18 18M10.6 5.2A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a15.6 15.6 0 0 1-3.2 4.1M6.6 6.6C4 8.3 2 12 2 12s3.6 7 10 7c1.3 0 2.5-.2 3.6-.6" /></>, size, className);

export const QrIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM14 21v-4M21 14v3M18 21h3" /></>, size, className);

export const ChevronLeftIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<path d="M15 18l-6-6 6-6" />, size, className);

export const WaffleIcon: React.FC<IconProps> = ({ size, className }) =>
  base(<path d="M15 18l-6-6 6-6" />, size, className);






