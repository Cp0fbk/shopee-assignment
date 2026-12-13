import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  MAX_TRANSITION_NOTE_LENGTH,
  STAGE_DESCRIPTIONS,
  STAGE_LABELS,
  type Stage,
  type VendorDto,
} from '@vot/shared';
import { ApiClientError } from '../../../lib/api-client';
import { useDialogFocusTrap } from '../../../lib/use-dialog-focus-trap';
import { useUpdateVendorStageMutation } from '../hooks/useVendors';
import {
  applyStaleVersionError,
  getInitialTargetStage,
  isModalAwaitingConflictRefresh,
  reconcileExternalVersionAdvance,
} from '../stage-modal-state';
import { StageBadge } from './StageBadge';

interface UpdateStageModalProps {
  vendor: VendorDto;
  isRefreshing: boolean;
  onClose: () => void;
}

export function UpdateStageModal({ vendor, isRefreshing, onClose }: UpdateStageModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const mutation = useUpdateVendorStageMutation();

  const [selectedStage, setSelectedStage] = useState<Stage | ''>(() =>
    getInitialTargetStage(vendor.allowedTransitions),
  );
  const [note, setNote] = useState<string>('');
  const [staleConflictNotice, setStaleConflictNotice] = useState<string | null>(null);
  const [conflictOnVersion, setConflictOnVersion] = useState<number | null>(null);
  const lastSeenVersionRef = useRef<number>(vendor.version);

  // When the persisted vendor version changes while the modal is open (after a 409 refetch
  // or external cache invalidation), surface a conflict notice and clear the target selection
  // so an earlier choice never double-advances or flips into an unintended rollback.
  useEffect(() => {
    if (vendor.version !== lastSeenVersionRef.current) {
      lastSeenVersionRef.current = vendor.version;
      setStaleConflictNotice((prev) => reconcileExternalVersionAdvance(prev).staleConflictNotice);
      setConflictOnVersion(null);
      setSelectedStage('');
    }
  }, [vendor.version]);

  useDialogFocusTrap(dialogRef, onClose, !mutation.isPending);

  const activeTransition = vendor.allowedTransitions.find((t) => t.to === selectedStage);
  const requiresNote = activeTransition?.requiresNote ?? false;
  const isNoteMissing = requiresNote && note.trim().length === 0;
  const isAwaitingConflictRefresh = isModalAwaitingConflictRefresh({
    currentVersion: vendor.version,
    conflictOnVersion,
    staleConflictNotice,
    isRefreshing,
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStage || isNoteMissing || mutation.isPending || isAwaitingConflictRefresh) {
      return;
    }

    setStaleConflictNotice(null);
    mutation.mutate(
      {
        vendorId: vendor.id,
        payload: {
          newStage: selectedStage,
          expectedVersion: vendor.version,
          note: note.trim().length > 0 ? note.trim() : undefined,
        },
      },
      {
        onSuccess: () => {
          onClose();
        },
        onError: (err) => {
          if (err instanceof ApiClientError && err.code === 'STALE_VERSION') {
            const next = applyStaleVersionError(vendor.version, err.message);
            setConflictOnVersion(next.conflictOnVersion);
            setSelectedStage(next.selectedStage);
            setStaleConflictNotice(next.staleConflictNotice);
          }
        },
      },
    );
  };

  const inlineError =
    mutation.isError &&
    !(mutation.error instanceof ApiClientError && mutation.error.code === 'STALE_VERSION')
      ? mutation.error instanceof Error
        ? mutation.error.message
        : 'Unable to update stage.'
      : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-stage-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-lg max-h-[calc(100vh-2rem)] flex flex-col rounded-2xl bg-white shadow-xl ring-1 ring-slate-200 overflow-hidden focus:outline-none"
      >
        <div className="shrink-0 flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="update-stage-title" className="text-base font-bold text-slate-900">
              Update Vendor Stage
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {vendor.name} · {vendor.region} (Record v{vendor.version})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {staleConflictNotice && (
            <div
              className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
              role="alert"
            >
              <p className="font-semibold">Concurrent update detected (409 Conflict)</p>
              <p className="mt-1">
                {isAwaitingConflictRefresh
                  ? 'Another coordinator updated this vendor. Loading latest stage...'
                  : staleConflictNotice}
              </p>
            </div>
          )}

          <div className="rounded-lg bg-slate-50 p-3.5 ring-1 ring-inset ring-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Current stage</span>
              <StageBadge stage={vendor.stage} />
            </div>
            <p className="mt-1.5 text-xs text-slate-600">{STAGE_DESCRIPTIONS[vendor.stage]}</p>
          </div>

          <fieldset disabled={isAwaitingConflictRefresh}>
            <legend className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
              Select target stage
            </legend>
            <div className="space-y-2.5">
              {vendor.allowedTransitions.map((transition) => {
                const isSelected = selectedStage === transition.to;
                const isRollback = transition.kind === 'ROLLBACK';
                return (
                  <label
                    key={transition.to}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-brand-500 bg-brand-50/50 ring-1 ring-brand-500'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="targetStage"
                      value={transition.to}
                      checked={isSelected}
                      onChange={() => setSelectedStage(transition.to)}
                      className="mt-0.5 h-4 w-4 text-brand-600 focus:ring-brand-500 border-slate-300"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {STAGE_LABELS[transition.to]}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            isRollback
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isRollback ? 'Rollback (-1 step)' : 'Advance (+1 step)'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {STAGE_DESCRIPTIONS[transition.to]}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="transition-note" className="text-xs font-semibold text-slate-700">
                {requiresNote ? 'Reason for rollback (required)' : 'Transition note (optional)'}
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {note.length}/{MAX_TRANSITION_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="transition-note"
              rows={3}
              maxLength={MAX_TRANSITION_NOTE_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required={requiresNote}
              placeholder={
                requiresNote
                  ? 'Explain why this vendor is being moved back (recorded in audit history)...'
                  : 'Optional context for this transition (e.g. Compliance approved on Slack)...'
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>

          {inlineError && (
            <div
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              role="alert"
            >
              {inlineError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                !selectedStage || isNoteMissing || mutation.isPending || isAwaitingConflictRefresh
              }
              className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {mutation.isPending
                ? 'Saving transition...'
                : isAwaitingConflictRefresh
                  ? 'Refreshing state...'
                  : 'Confirm stage update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
