import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import "./idleModal.css";

interface IdleWarningModalProps {
  isOpen: boolean;
  secondsRemaining: number;
  onStay: () => void;
  onSignOut: () => void;
}

const IdleWarningModal: React.FC<IdleWarningModalProps> = ({ isOpen, secondsRemaining, onStay, onSignOut }) => {
  const { t } = useTranslation();
  const stayButtonRef = useRef<HTMLButtonElement>(null);

  // Move focus into the dialog when it opens, and trap Escape to mean
  // "stay signed in" rather than silently closing with nothing decided.
  useEffect(() => {
    if (isOpen) {
      stayButtonRef.current?.focus();
      const handleKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") onStay();
      };
      window.addEventListener("keydown", handleKey);
      return () => window.removeEventListener("keydown", handleKey);
    }
  }, [isOpen, onStay]);

  if (!isOpen) return null;

  return (
    <div className="idle-modal-overlay" role="presentation">
      <div
        className="idle-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="idle-modal-title"
        aria-describedby="idle-modal-desc"
      >
        <h2 id="idle-modal-title">{t("idle.title")}</h2>
        <p id="idle-modal-desc" aria-live="assertive">
          {t("idle.message", { seconds: secondsRemaining })}
        </p>
        <div className="idle-modal-countdown" aria-hidden="true">
          {secondsRemaining}
        </div>
        <div className="idle-modal-actions">
          <button ref={stayButtonRef} className="btn-primary" onClick={onStay}>
            {t("idle.stayButton")}
          </button>
          <button className="btn-outline" onClick={onSignOut}>
            {t("idle.signOutButton")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default IdleWarningModal;
