import React, { type CSSProperties } from "react";
import type { IconName } from "./IconsList";
import { Icons } from "./IconsList";

interface IconProps {
  iconName: IconName;
  className?: string;
  label?: string;
  style?: CSSProperties;
}

const Icon: React.FC<IconProps> = ({ iconName, className, label, style }) => {
  const IconComponent = Icons[iconName];
  return (
      <span
          className={className}
          style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
      >
        <IconComponent style={style} />
        {label && <span>{label}</span>}
    </span>
  );
};


export default Icon;
