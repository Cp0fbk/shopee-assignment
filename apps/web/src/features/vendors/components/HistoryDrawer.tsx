import { useRef } from 'react';
import { STAGE_LABELS, getStageIndex, type VendorDto } from '@vot/shared';
import { formatDateTime } from '../../../lib/format';
import { useDialogFocusTrap } from '../../../lib/use-dialog-focus-trap';
import { useVendorHistoryQuery } from '../hooks/useVendors';
import { StageBadge } from './StageBadge';

interface HistoryDrawerProps {
  vendor: VendorDto;
  onClose: () => void;
}

export function HistoryDrawer({ vendor, onClose }: HistoryDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const historyQuery = useVendorHistoryQuery(vendor.id);

  useDialogFocusTrap(drawerRef, onClose, true);

  const entries = historyQuery.data?.entries ?? [];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-drawer-title"
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        className="w-full max-w-md bg-white h-full shadow-2xl ring-1 ring-slate-200 flex flex-col focus:outline-none"
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="history-drawer-title" className="text-base font-bold text-slate-900">
              Stage Audit History
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {vendor.name} · {vendor.region}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            ✕
          </button>
        </div>

        <div className="border-b border-slate-100 bg-slate-50 px-6 py-3 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">Current stage</span>
          <StageBadge stage={vendor.stage} />
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {historyQuery.isLoading ? (
            <p className="text-xs text-slate-500 py-6 text-center" role="status">
              Loading audit timeline...
            </p>
          ) : historyQuery.isError ? (
            <div
              className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-700"
              role="alert"
            >
              {historyQuery.error instanceof Error
                ? historyQuery.error.message
                : 'Failed to load vendor history.'}
            </div>
          ) : entries.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No stage history recorded for this vendor yet.
            </p>
          ) : (
            <ol className="relative border-l border-slate-200 ml-2.5 space-y-6">
              {entries.map((entry) => {
                const isRollback =
                  entry.previousStage !== null &&
                  getStageIndex(entry.newStage) < getStageIndex(entry.previousStage);

                return (
                  <li key={entry.id} className="ml-5">
                    <span
                      className={`absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full ring-4 ring-white ${
                        entry.isInitialImport
                          ? 'bg-slate-400'
                          : isRollback
                            ? 'bg-amber-500'
                            : 'bg-brand-600'
                      }`}
                      aria-hidden="true"
                    />

                    {entry.isInitialImport ? (
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-700">
                            Initial Spreadsheet Import
                          </span>
                          <time
                            dateTime={entry.changedAt}
                            className="text-[11px] text-slate-400 tabular-nums"
                          >
                            {formatDateTime(entry.changedAt)}
                          </time>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Seeded at stage{' '}
                          <span className="font-medium text-slate-800">
                            {STAGE_LABELS[entry.newStage]}
                          </span>
                        </p>
                        {entry.note && (
                          <p className="mt-1 text-[11px] text-slate-500 italic">{entry.note}</p>
                        )}
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {entry.changedBy?.name ?? 'Unknown Coordinator'}
                          </span>
                          <time
                            dateTime={entry.changedAt}
                            className="text-[11px] text-slate-500 tabular-nums"
                          >
                            {formatDateTime(entry.changedAt)}
                          </time>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-700">
                          {entry.previousStage && (
                            <>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                                {STAGE_LABELS[entry.previousStage]}
                              </span>
                              <span aria-hidden="true" className="text-slate-400">
                                →
                              </span>
                            </>
                          )}
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 font-medium text-white">
                            {STAGE_LABELS[entry.newStage]}
                          </span>
                          {isRollback && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              Rollback
                            </span>
                          )}
                        </div>

                        {entry.note && (
                          <blockquote className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 ring-1 ring-inset ring-slate-200">
                            “{entry.note}”
                          </blockquote>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
