import React, { useEffect } from "react";
import { CloseIcon, BellIcon } from "@components/common/Icons";

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  // Always rendered so the CSS transition can play in both directions
  const openClass = isOpen ? "open" : "";

  return (
      <>
        <div
            className={`notif-panel-overlay ${openClass}`}
            onClick={onClose}
            aria-hidden="true"
        />
        <div
            className={`notif-panel ${openClass}`}
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
        >
          <div className="notif-panel-header">
            <h2>Notifications</h2>
            <button className="notif-panel-close tap-target" onClick={onClose} aria-label="Close notifications">
              <CloseIcon size={20} />
            </button>
          </div>
          <div className="notif-panel-body">
            <div className="empty-state">
              <BellIcon size={40} className="empty-state-icon" />
              <p>You're all caught up - no notifications yet.</p>
            </div>
          </div>
        </div>
      </>
  );
};

export default NotificationPanel;