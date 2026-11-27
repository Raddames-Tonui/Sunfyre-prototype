import React, { useState } from "react";
import { maskValue } from "@/utils/format";

interface MaskedValueProps {
  value: string;
  visibleTail?: number;
  label?: string;
  className?: string;
}

/**
 * Renders a sensitive value (account number, ID number, card number)
 * masked by default with an explicit reveal toggle. Also tagged
 * data-sensitive so PrivacyGuardProvider blurs it automatically if the
 * tab loses focus while it happens to be revealed.
 */
const MaskedValue: React.FC<MaskedValueProps> = ({ value, visibleTail = 4, label = "value", className = "" }) => {
  const [revealed, setRevealed] = useState(false);

  return (
    <span className={`masked-value ${className}`}>
      <span data-sensitive="true" className="masked-value-text">
        {revealed ? value : maskValue(value, visibleTail)}
      </span>
      <button
        type="button"
        className="masked-value-toggle tap-target"
        onClick={() => setRevealed((r) => !r)}
        aria-pressed={revealed}
        aria-label={revealed ? `Hide ${label}` : `Show ${label}`}
      >
        {revealed ? "Hide" : "Show"}
      </button>
    </span>
  );
};

export default MaskedValue;
