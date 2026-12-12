import { STAGES, STAGE_LABELS, isStage, type Stage } from '@vot/shared';

interface VendorFiltersProps {
  visibleCount: number;
  totalCount: number;
  stageFilter: Stage | 'ALL';
  onStageFilterChange: (next: Stage | 'ALL') => void;
  searchQuery: string;
  onSearchQueryChange: (next: string) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

export function VendorFilters({
  visibleCount,
  totalCount,
  stageFilter,
  onStageFilterChange,
  searchQuery,
  onSearchQueryChange,
  onResetFilters,
  hasActiveFilters,
}: VendorFiltersProps) {
  return (
    <div className="bg-white rounded-xl ring-1 ring-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <p className="text-xs text-slate-600 tabular-nums">
        Showing <strong className="font-semibold text-slate-900">{visibleCount}</strong> of{' '}
        <strong className="font-semibold text-slate-900">{totalCount}</strong> vendors
      </p>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="flex items-center gap-2">
          <label htmlFor="stage-filter" className="text-xs font-medium text-slate-600 shrink-0">
            Stage
          </label>
          <select
            id="stage-filter"
            value={stageFilter}
            onChange={(e) => {
              const raw = e.target.value;
              onStageFilterChange(isStage(raw) ? raw : 'ALL');
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            <option value="ALL">All stages</option>
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {STAGE_LABELS[stage]}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <label htmlFor="vendor-search" className="sr-only">
            Search vendors by name, region, or owner
          </label>
          <input
            id="vendor-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search vendor, region, or owner..."
            className="w-full sm:w-56 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-xs font-medium text-brand-600 hover:text-brand-700 underline px-1 self-start sm:self-center"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
