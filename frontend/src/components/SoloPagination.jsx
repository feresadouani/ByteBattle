/**
 * Pagination for Solo mode stage grid (dark theme).
 */
export default function SoloPagination({
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    onPageChange,
}) {
    if (totalItems === 0 || totalPages <= 1) {
        return null;
    }

    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(currentPage * pageSize, totalItems);

    const windowSize = Math.min(totalPages, 7);
    const pageNumbers = Array.from({ length: windowSize }, (_, i) => {
        let p = i + 1;
        if (totalPages > 7) {
            const half = Math.floor(7 / 2);
            const startPage = Math.max(1, Math.min(currentPage - half, totalPages - 6));
            p = startPage + i;
        }
        return p;
    });

    return (
        <nav className="solo-pagination" aria-label="Stage list pagination">
            <p className="solo-pagination-summary">
                Showing <strong>{start}</strong>–<strong>{end}</strong> of <strong>{totalItems}</strong> stages
            </p>
            <ul className="solo-pagination-list">
                <li>
                    <button
                        type="button"
                        className="solo-pagination-btn solo-pagination-btn--nav"
                        disabled={currentPage <= 1}
                        onClick={() => onPageChange(currentPage - 1)}
                        aria-label="Previous page"
                    >
                        ‹
                    </button>
                </li>
                {pageNumbers.map((p) => (
                    <li key={p}>
                        <button
                            type="button"
                            className={`solo-pagination-btn${p === currentPage ? ' is-active' : ''}`}
                            onClick={() => onPageChange(p)}
                            aria-label={`Page ${p}`}
                            aria-current={p === currentPage ? 'page' : undefined}
                        >
                            {p}
                        </button>
                    </li>
                ))}
                <li>
                    <button
                        type="button"
                        className="solo-pagination-btn solo-pagination-btn--nav"
                        disabled={currentPage >= totalPages}
                        onClick={() => onPageChange(currentPage + 1)}
                        aria-label="Next page"
                    >
                        ›
                    </button>
                </li>
            </ul>
        </nav>
    );
}
