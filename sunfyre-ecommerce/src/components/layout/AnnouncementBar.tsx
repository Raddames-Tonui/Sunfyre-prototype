import React from 'react';
import { Link } from '@tanstack/react-router';
import { useUIStore } from '@/store/uiStore';
import { useQuery } from '@tanstack/react-query';
import { fetchAnnouncement } from '@/lib/api';
import './AnnouncementBar.css';

export const AnnouncementBar: React.FC = () => {
  const { announcementDismissed, dismissAnnouncement } = useUIStore();
  const { data: ann } = useQuery({ queryKey: ['announcement'], queryFn: fetchAnnouncement });
  if (!ann || !ann.active || announcementDismissed) return null;
  return (
    <div className="announcement-bar">
      <div className="announcement-bar__content">
        <p className="announcement-bar__text">
          {ann.message}
          {ann.link && (
            <Link to={ann.link} className="announcement-bar__link"> {ann.linkLabel} →</Link>
          )}
        </p>
      </div>
      <button className="announcement-bar__close" onClick={dismissAnnouncement} aria-label="Close announcement">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M18 6 6 18M6 6l12 12"/>
        </svg>
      </button>
    </div>
  );
};
