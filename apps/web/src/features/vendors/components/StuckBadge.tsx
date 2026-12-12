import type { Stage } from '@vot/shared';

interface StuckBadgeProps {
  stage: Stage;
  isStuck: boolean;
  thresholdDays: number;
}

export function StuckBadge({ stage, isStuck, thresholdDays }: StuckBadgeProps) {
  if (stage === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
        <span aria-hidden="true">●</span>
        <span>Completed</span>
      </span>
    );
  }

  if (isStuck) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200"
        title={`Exceeded ${thresholdDays}-day stage threshold`}
      >
        <svg
          className="h-3.5 w-3.5 text-red-600 shrink-0"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z"
            clipRule="evenodd"
          />
        </svg>
        <span>Stuck (&gt; {thresholdDays}d)</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
      <span aria-hidden="true">●</span>
      <span>On track</span>
    </span>
  );
}
