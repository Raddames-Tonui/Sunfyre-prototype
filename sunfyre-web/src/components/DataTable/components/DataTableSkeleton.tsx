import React, { useEffect, useState } from "react";

const ROW_HEIGHT_PX = 37;
const MIN_ROWS = 12;

interface Props {
    scrollRef: React.RefObject<HTMLDivElement | null>;
    colCount: number;
}

export function DataTableSkeleton({ scrollRef, colCount }: Props) {
    const [rowCount, setRowCount] = useState(MIN_ROWS);

    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;

        const measure = () => {
            const height = el.clientHeight || 0;
            setRowCount(Math.max(MIN_ROWS, Math.ceil(height / ROW_HEIGHT_PX) + 2));
        };

        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [scrollRef]);

    return (
        <>
            {Array.from({ length: rowCount }).map((_, i) => (
                <tr key={i} className="ndt-row ndt-row--skeleton">
                    {Array.from({ length: colCount }).map((_, j) => (
                        <td key={j} className="ndt-td">
                            <div className="ndt-skeleton" style={{ width: `${45 + ((i * 5 + j * 11) % 45)}%` }} />
                        </td>
                    ))}
                </tr>
            ))}
        </>
    );
}