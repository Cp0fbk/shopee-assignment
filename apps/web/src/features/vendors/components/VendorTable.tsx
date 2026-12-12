import { formatStageDuration, type VendorDto } from '@vot/shared';
import { formatShortDate } from '../../../lib/format';
import { StageBadge } from './StageBadge';
import { StuckBadge } from './StuckBadge';

interface VendorTableProps {
  vendors: readonly VendorDto[];
  serverNowIso: string;
  thresholdDays: number;
  onOpenUpdateStage: (vendorId: string) => void;
  onOpenHistory: (vendorId: string) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

export function VendorTable({
  vendors,
  serverNowIso,
  thresholdDays,
  onOpenUpdateStage,
  onOpenHistory,
  onResetFilters,
  hasActiveFilters,
}: VendorTableProps) {
  const serverNow = new Date(serverNowIso);

  if (vendors.length === 0) {
    return (
      <div className="bg-white rounded-xl ring-1 ring-slate-200 py-12 px-6 text-center">
        <p className="text-sm font-medium text-slate-800">No vendors match the current filters.</p>
        <p className="mt-1 text-xs text-slate-500">
          Try clearing the stage or search filter to see all onboarding records.
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 inline-flex items-center rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl ring-1 ring-slate-200 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left">
          <thead className="bg-slate-50/80">
            <tr>
              <th
                scope="col"
                className="py-3 pl-4 pr-3 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:pl-6"
              >
                Vendor
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Current Stage
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Time in Stage
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Owner
              </th>
              <th
                scope="col"
                className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Notes
              </th>
              <th
                scope="col"
                className="py-3 pl-3 pr-4 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 sm:pr-6"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {vendors.map((vendor) => {
              const durationLabel = formatStageDuration(new Date(vendor.stageEnteredAt), serverNow);
              return (
                <tr
                  key={vendor.id}
                  className={
                    vendor.isStuck
                      ? 'bg-red-50/30 hover:bg-red-50/60 transition-colors'
                      : 'hover:bg-slate-50/80 transition-colors'
                  }
                >
                  <td className="py-3.5 pl-4 pr-3 sm:pl-6 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {vendor.isStuck && (
                        <span
                          className="inline-block h-2 w-2 rounded-full bg-red-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{vendor.name}</div>
                        <div className="text-xs text-slate-500">{vendor.region}</div>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <StageBadge stage={vendor.stage} />
                  </td>

                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <div
                      className={`text-sm font-semibold tabular-nums ${
                        vendor.isStuck ? 'text-red-700' : 'text-slate-800'
                      }`}
                    >
                      {durationLabel}
                    </div>
                    <div className="text-xs text-slate-500">
                      Since {formatShortDate(vendor.stageEnteredAt)}
                    </div>
                  </td>

                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <StuckBadge
                      stage={vendor.stage}
                      isStuck={vendor.isStuck}
                      thresholdDays={thresholdDays}
                    />
                  </td>

                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                        {vendor.owner.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="text-sm text-slate-700">{vendor.owner.name}</span>
                    </div>
                  </td>

                  <td className="px-3 py-3.5 max-w-xs">
                    {vendor.notes ? (
                      <p className="text-xs text-slate-700 line-clamp-2" title={vendor.notes}>
                        {vendor.notes}
                      </p>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>

                  <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap sm:pr-6">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenUpdateStage(vendor.id)}
                        aria-label={`Update stage for ${vendor.name}`}
                        className="rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
                      >
                        Update stage
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenHistory(vendor.id)}
                        aria-label={`View stage history for ${vendor.name}`}
                        className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors"
                      >
                        History
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
