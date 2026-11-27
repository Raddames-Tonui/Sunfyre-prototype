import React from "react";

interface ArrowProps {
    size?: number;
    className?: string;
}

const svgProps = (size: number) => ({
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
});

export const ChevronDownIcon: React.FC<ArrowProps> = ({ size = 16, className }) => (
    <svg {...svgProps(size)} className={className}>
        <polyline points="6 9 12 15 18 9" />
    </svg>
);

export const ChevronUpIcon: React.FC<ArrowProps> = ({ size = 16, className }) => (
    <svg {...svgProps(size)} className={className}>
        <polyline points="6 15 12 9 18 15" />
    </svg>
);

export const ArrowLeftSmallIcon: React.FC<ArrowProps> = ({ size = 18, className }) => (
    <svg {...svgProps(size)} className={className}>
        <path d="M19 12H5" />
        <polyline points="12 19 5 12 12 5" />
    </svg>
);

export const ArrowRightSmallIcon: React.FC<ArrowProps> = ({ size = 16, className }) => (
    <svg {...svgProps(size)} className={className}>
        <path d="M5 12h14" />
        <polyline points="12 5 19 12 12 19" />
    </svg>
);
