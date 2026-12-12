import { useMemo, useState } from 'react';
import type { CoordinatorDto, Stage } from '@vot/shared';
import { formatShortDate } from '../../../lib/format';
import { useLogoutMutation } from '../../auth/hooks/useSession';
import { useVendorsQuery } from '../hooks/useVendors';
import { HistoryDrawer } from './HistoryDrawer';
import { SummaryCounters, type QuickStatusFilter } from './SummaryCounters';
import { UpdateStageModal } from './UpdateStageModal';
import { VendorFilters } from './VendorFilters';
import { VendorTable } from './VendorTable';

interface VendorsPageProps {
  coordinator: CoordinatorDto;
}

type ActiveOverlay =
  | { readonly type: 'update'; readonly vendorId: string }
  | { readonly type: 'history'; readonly vendorId: string }
  | null;

export function VendorsPage({ coordinator }: VendorsPageProps) {
  const [statusFilter, setStatusFilter] = useState<QuickStatusFilter>('ALL');
  const [stageFilter, setStageFilter] = useState<Stage | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeOverlay, setActiveOverlay] = useState<ActiveOverlay>(null);

  const vendorsQuery = useVendorsQuery({
    pauseBackgroundRefetch: activeOverlay?.type === 'update',
  });
  const logoutMutation = useLogoutMutation();

  const allVendors = vendorsQuery.data?.vendors ?? [];
  const meta = vendorsQuery.data?.meta;
  const thresholdDays = meta?.stuckThresholdDays ?? 7;
  const serverNowIso = meta?.now ?? new Date().toISOString();

  const filteredVendors = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return allVendors.filter((vendor) => {
      if (statusFilter === 'STUCK' && !vendor.isStuck) return false;
      if (statusFilter === 'ACTIVE' && vendor.stage !== 'ACTIVE') return false;
      if (statusFilter === 'IN_PROGRESS' && vendor.stage === 'ACTIVE') return false;
      if (stageFilter !== 'ALL' && vendor.stage !== stageFilter) return false;
      if (normalizedQuery.length > 0) {
        const matchesName = vendor.name.toLowerCase().includes(normalizedQuery);
        const matchesRegion = vendor.region.toLowerCase().includes(normalizedQuery);
        const matchesOwner = vendor.owner.name.toLowerCase().includes(normalizedQuery);
        if (!matchesName && !matchesRegion && !matchesOwner) return false;
      }
      return true;
    });
  }, [allVendors, statusFilter, stageFilter, searchQuery]);

  const hasActiveFilters =
    statusFilter !== 'ALL' || stageFilter !== 'ALL' || searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setStatusFilter('ALL');
    setStageFilter('ALL');
    setSearchQuery('');
  };

  const updatingVendor =
    activeOverlay?.type === 'update'
      ? (allVendors.find((v) => v.id === activeOverlay.vendorId) ?? null)
      : null;

  const historyVendor =
    activeOverlay?.type === 'history'
      ? (allVendors.find((v) => v.id === activeOverlay.vendorId) ?? null)
      : null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-brand-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
              VO
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Vendor Onboarding Tracker
              </h1>
              <p className="text-xs text-slate-500">
                Today: {formatShortDate(serverNowIso)} · Stuck threshold: &gt; {thresholdDays} days
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full bg-slate-100 pl-2 pr-3 py-1">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                {coordinator.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="text-xs font-medium text-slate-800">
                Signed in as <strong className="font-semibold">{coordinator.name}</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {vendorsQuery.isLoading ? (
          <div
            className="bg-white rounded-xl ring-1 ring-slate-200 py-14 text-center"
            role="status"
          >
            <p className="text-sm text-slate-500">Loading vendor onboarding pipeline...</p>
          </div>
        ) : vendorsQuery.isError ? (
          <div
            className="bg-red-50 border border-red-200 rounded-xl p-5 text-sm text-red-800"
            role="alert"
          >
            <p className="font-semibold">Failed to load vendor list</p>
            <p className="mt-1 text-xs text-red-700">
              {vendorsQuery.error instanceof Error
                ? vendorsQuery.error.message
                : 'Unexpected server error.'}
            </p>
            <button
              type="button"
              onClick={() => void vendorsQuery.refetch()}
              className="mt-3 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <SummaryCounters
              vendors={allVendors}
              thresholdDays={thresholdDays}
              activeFilter={statusFilter}
              onSelectFilter={setStatusFilter}
            />

            <VendorFilters
              visibleCount={filteredVendors.length}
              totalCount={allVendors.length}
              stageFilter={stageFilter}
              onStageFilterChange={setStageFilter}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              onResetFilters={handleResetFilters}
              hasActiveFilters={hasActiveFilters}
            />

            <VendorTable
              vendors={filteredVendors}
              serverNowIso={serverNowIso}
              thresholdDays={thresholdDays}
              onOpenUpdateStage={(vendorId) => setActiveOverlay({ type: 'update', vendorId })}
              onOpenHistory={(vendorId) => setActiveOverlay({ type: 'history', vendorId })}
              onResetFilters={handleResetFilters}
              hasActiveFilters={hasActiveFilters}
            />
          </>
        )}
      </main>

      {updatingVendor && (
        <UpdateStageModal
          key={updatingVendor.id}
          vendor={updatingVendor}
          isRefreshing={vendorsQuery.isFetching}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {historyVendor && (
        <HistoryDrawer vendor={historyVendor} onClose={() => setActiveOverlay(null)} />
      )}
    </div>
  );
}
