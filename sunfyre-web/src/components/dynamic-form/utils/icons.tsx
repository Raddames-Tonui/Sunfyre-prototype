
export function ErrorIcon() {
    return (
        <svg
            className="ndt-df-error-icon"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="7" x2="12" y2="13" />
            <circle cx="12" cy="17" r="1" fill="currentColor" />
        </svg>
    );
}



export function ChevronIcon({ collapsed }: { collapsed: boolean }) {
    return (
        <svg
            className={`ndt-df-chevron${collapsed ? " ndt-df-chevron--collapsed" : ""}`}
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <polyline points="4 6 8 10 12 6" />
        </svg>
    );
}


