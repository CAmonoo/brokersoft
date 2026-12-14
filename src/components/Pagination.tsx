import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
  onItemsPerPageChange: (itemsPerPage: number) => void;
  pageSizeOptions?: number[];
  activePageClassName?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  itemLabel,
  onPageChange,
  onItemsPerPageChange,
  pageSizeOptions = [10, 15, 25, 50, 100],
  activePageClassName = 'bg-teal-700 text-white shadow-md shadow-teal-900/20',
}) => {
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);
  const pages: (number | string)[] = [];

  if (totalPages <= 7) {
    for (let page = 1; page <= totalPages; page++) pages.push(page);
  } else {
    pages.push(1);
    if (currentPage > 3) pages.push('...');
    for (let page = Math.max(2, currentPage - 1); page <= Math.min(totalPages - 1, currentPage + 1); page++) {
      pages.push(page);
    }
    if (currentPage < totalPages - 2) pages.push('...');
    pages.push(totalPages);
  }

  return (
    <div className="flex flex-col items-center justify-between gap-4 border-t border-black/[0.05] bg-white p-4 sm:flex-row">
      <div className="flex flex-wrap items-center gap-3 text-xs text-black/60">
        <p className="text-black/50">
          Showing <span className="font-medium text-apple-dark">{startItem}-{endItem}</span> of{' '}
          <span className="font-medium text-apple-dark">{totalItems}</span> {itemLabel}
        </p>
        <label className="ml-1 flex items-center gap-1.5">
          <span className="text-black/40">Rows per page:</span>
          <select
            value={itemsPerPage}
            onChange={(event) => onItemsPerPageChange(Number(event.target.value))}
            aria-label="Rows per page"
            className="cursor-pointer rounded-lg border border-black/[0.08] bg-black/[0.03] px-2 py-1 text-xs font-medium text-apple-dark focus:border-apple-blue focus:outline-none"
          >
            {pageSizeOptions.map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
      </div>

      <nav aria-label={`${itemLabel} pagination`} className="flex flex-wrap items-center justify-center gap-1.5">
        <button type="button" disabled={currentPage === 1} onClick={() => onPageChange(1)} className="flex cursor-pointer items-center justify-center rounded-xl border border-black/[0.08] p-2 font-medium text-apple-dark transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30" title="First Page" aria-label="First page">
          <ChevronsLeft className="h-4 w-4" />
        </button>
        <button type="button" disabled={currentPage === 1} onClick={() => onPageChange(Math.max(1, currentPage - 1))} className="flex cursor-pointer items-center gap-1 rounded-xl border border-black/[0.08] px-3 py-2 text-xs font-medium text-apple-dark transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30" title="Previous Page">
          <ChevronLeft className="h-4 w-4" /><span className="hidden sm:inline">Previous</span>
        </button>
        <div className="flex items-center gap-1">
          {pages.map((page, index) => typeof page === 'number' ? (
            <button key={page} type="button" aria-current={currentPage === page ? 'page' : undefined} onClick={() => onPageChange(page)} className={`h-8 w-8 cursor-pointer rounded-xl text-xs font-medium transition-all ${currentPage === page ? activePageClassName : 'border border-black/[0.06] text-black/70 hover:bg-black/5'}`}>
              {page}
            </button>
          ) : <span key={`ellipsis-${index}`} className="select-none px-1.5 text-xs font-medium text-black/30">...</span>)}
        </div>
        <button type="button" disabled={currentPage === totalPages} onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} className="flex cursor-pointer items-center gap-1 rounded-xl border border-black/[0.08] px-3 py-2 text-xs font-medium text-apple-dark transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30" title="Next Page">
          <span className="hidden sm:inline">Next</span><ChevronRight className="h-4 w-4" />
        </button>
        <button type="button" disabled={currentPage === totalPages} onClick={() => onPageChange(totalPages)} className="flex cursor-pointer items-center justify-center rounded-xl border border-black/[0.08] p-2 font-medium text-apple-dark transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-30" title="Last Page" aria-label="Last page">
          <ChevronsRight className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
};
