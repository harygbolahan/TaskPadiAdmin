import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  pageInfo: { currentPage: number; lastPage: number; total: number } | null;
  page: number;
  onPageChange: (page: number) => void;
  /** Plural noun for the footer summary, e.g. "tasks". */
  label: string;
}

// Page numbers to render: first, last, and a window around the current page,
// with null marking a gap ("…").
function pageItems(current: number, last: number): (number | null)[] {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
  const start = Math.max(2, current - 1);
  const end = Math.min(last - 1, current + 1);
  const items: (number | null)[] = [1];
  if (start > 2) items.push(null);
  for (let p = start; p <= end; p++) items.push(p);
  if (end < last - 1) items.push(null);
  items.push(last);
  return items;
}

const navButton =
  'bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 disabled:hover:bg-muted disabled:cursor-not-allowed font-bold transition-all border-none cursor-pointer flex items-center gap-1';

export function Pagination({ pageInfo, page, onPageChange, label }: PaginationProps) {
  const navRef = useRef<HTMLElement>(null);
  if (!pageInfo || pageInfo.lastPage <= 1) return null;

  function goTo(p: number) {
    if (p < 1 || p > pageInfo!.lastPage || p === page) return;
    onPageChange(p);
    // The app shell scrolls an inner container, not the window.
    navRef.current?.closest('.overflow-y-auto')?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <nav
      ref={navRef}
      aria-label="Pagination"
      className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm"
    >
      <span className="text-muted-foreground text-center sm:text-left">
        Showing Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> —{' '}
        <strong className="text-foreground">{pageInfo.total}</strong> total {label}
      </span>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button disabled={page === 1} onClick={() => goTo(page - 1)} className={navButton}>
          <ChevronLeft className="size-4" /> <span className="hidden sm:inline">Previous</span>
        </button>
        {pageItems(page, pageInfo.lastPage).map((p, i) =>
          p === null ? (
            <span key={`gap-${i}`} className="px-1.5 text-muted-foreground select-none">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => goTo(p)}
              aria-current={p === page ? 'page' : undefined}
              className={`min-w-9 h-9 px-2 rounded-xl font-bold transition-all border-none cursor-pointer ${
                p === page
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-muted hover:bg-muted/80 text-foreground'
              }`}
            >
              {p}
            </button>
          ),
        )}
        <button disabled={page === pageInfo.lastPage} onClick={() => goTo(page + 1)} className={navButton}>
          <span className="hidden sm:inline">Next</span> <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
