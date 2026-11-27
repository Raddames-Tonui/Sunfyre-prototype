export function LevelBadge({ level }: { level?: string | null }) {
    if (!level) return null;
    return <span className={`ndt-level ndt-level--${level.toLowerCase()}`}>{level}</span>;
}