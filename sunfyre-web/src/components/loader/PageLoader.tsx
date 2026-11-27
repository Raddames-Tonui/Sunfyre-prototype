import React from "react";
import { useTranslation } from "react-i18next";
import "@components/loader/pageLoader.css";

const PageLoader: React.FC<{ label?: string; fullViewport?: boolean }> = ({ label, fullViewport = false }) => {
  const { t } = useTranslation();
  return (
    <div className={`page-loader ${fullViewport ? "full-viewport" : ""}`} role="status" aria-live="polite" aria-busy="true">
      <div className="monitor-loader">
        <div className="ml-grid" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, i) => (
            <span key={i} />
          ))}
        </div>
        <p className="ml-text">{label ?? t("common.loading")}</p>
      </div>
    </div>
  );
};

export default PageLoader;
