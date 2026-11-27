import { useNewDataTable } from "../DataTable";

export function DataTableFooter() {
    const { paginationMode } = useNewDataTable();
    return paginationMode === "offset" ? <OffsetPagination /> : <InfiniteStatus />;
}

function InfiniteStatus() {
    const { data, hasMore, isFetchingNext, onFetchNext } = useNewDataTable();
    const count = data.length;

    return (
        <div className="ndt-pagination ndt-pagination--infinite">
        <span className="ndt-pagination-info">
          {isFetchingNext
              ? `Loading more… (${count} loaded so far)`
              : hasMore
                  ? `${count} row${count === 1 ? "" : "s"} loaded - more available`
                  : `${count} row${count === 1 ? "" : "s"} - end of results`}
        </span>
            {hasMore && !isFetchingNext && (
                <button className="ndt-page-btn" onClick={onFetchNext}>Load more</button>
            )}
        </div>
    );
}

function OffsetPagination() {
    const { q, pagination } = useNewDataTable();
    if (!pagination) return null;
    const { page, lastPage, total, pageSize } = pagination;
    const pages = getPageRange(page, lastPage);

    return (
        <div className="ndt-pagination">
        <span className="ndt-pagination-info">
          {total === 0 ? "No results" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}
        </span>
            <div className="ndt-pagination-controls">
                <button className="ndt-page-btn" disabled={page <= 1} onClick={() => q.pagination.setPage(1)} title="First page">«</button>
                <button className="ndt-page-btn" disabled={page <= 1} onClick={() => q.pagination.setPage(page - 1)}>‹ Prev</button>
                {pages.map((p, i) => p === "..." ? (
                    <span key={`ellipsis-${i}`} className="ndt-page-ellipsis">…</span>
                ) : (
                    <button key={p} className={`ndt-page-btn ${p === page ? "ndt-page-btn--active" : ""}`} onClick={() => q.pagination.setPage(p as number)}>{p}</button>
                ))}
                <button className="ndt-page-btn" disabled={page >= lastPage} onClick={() => q.pagination.setPage(page + 1)}>Next ›</button>
                <button className="ndt-page-btn" disabled={page >= lastPage} onClick={() => q.pagination.setPage(lastPage)} title="Last page">»</button>
            </div>
        </div>
    );
}

function getPageRange(current: number, total: number): (number | "...")[] {
    if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
    if (current <= 4) return [1, 2, 3, 4, 5, "...", total];
    if (current >= total - 3) return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
    return [1, "...", current - 1, current, current + 1, "...", total];
}