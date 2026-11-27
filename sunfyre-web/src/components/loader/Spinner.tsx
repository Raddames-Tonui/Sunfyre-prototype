import "@components/loader/Spinner.css"

type SpinnerProps = {
    size?: number;
    className?: string;
};

export default function Spinner({
                                    size = 16,
                                    className = "",
                                }: SpinnerProps) {
    return (
        <svg
            className={`ui-spinner ${className}`}
            width={size}
            height={size}
            viewBox="0 0 50 50"
            aria-hidden="true"
        >
            <circle
                className="ui-spinner-track"
                cx="25"
                cy="25"
                r="20"
                fill="none"
            />
            <circle
                className="ui-spinner-head"
                cx="25"
                cy="25"
                r="20"
                fill="none"
            />
        </svg>
    );
}
