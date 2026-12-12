import type { VendorDto } from '@vot/shared';

export type QuickStatusFilter = 'ALL' | 'IN_PROGRESS' | 'STUCK' | 'ACTIVE';

interface SummaryCountersProps {
  vendors: readonly VendorDto[];
  thresholdDays: number;
  activeFilter: QuickStatusFilter;
  onSelectFilter: (filter: QuickStatusFilter) => void;
}

export function SummaryCounters({
  vendors,
  thresholdDays,
  activeFilter,
  onSelectFilter,
}: SummaryCountersProps) {
  const totalCount = vendors.length;
  const activeCount = vendors.filter((v) => v.stage === 'ACTIVE').length;
  const inProgressCount = totalCount - activeCount;
  const stuckCount = vendors.filter((v) => v.isStuck).length;

  const cards: Array<{
    key: QuickStatusFilter;
    label: string;
    value: number;
    subtext: string;
    highlight?: boolean;
  }> = [
    {
      key: 'ALL',
      label: 'Total Vendors',
      value: totalCount,
      subtext: 'All tracked regional records',
    },
    {
      key: 'IN_PROGRESS',
      label: 'In Progress',
      value: inProgressCount,
      subtext: 'Stages 1–4 onboarding',
    },
    {
      key: 'STUCK',
      label: `Stuck (> ${thresholdDays}d)`,
      value: stuckCount,
      subtext: 'Needs coordinator follow-up',
      highlight: stuckCount > 0,
    },
    {
      key: 'ACTIVE',
      label: 'Active',
      value: activeCount,
      subtext: 'Completed onboarding',
    },
  ];

  return (
    <section
      aria-label="Onboarding summary counters"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
    >
      {cards.map((card) => {
        const isSelected = activeFilter === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectFilter(isSelected && card.key !== 'ALL' ? 'ALL' : card.key)}
            aria-pressed={isSelected}
            className={`text-left rounded-xl p-4 bg-white ring-1 transition-all focus:outline-none focus:ring-2 focus:ring-brand-500 ${
              isSelected
                ? 'ring-2 ring-brand-500 shadow-sm'
                : card.highlight
                  ? 'ring-red-200 hover:ring-red-300'
                  : 'ring-slate-200 hover:ring-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-xs font-semibold uppercase tracking-wide ${
                  card.highlight ? 'text-red-700' : 'text-slate-500'
                }`}
              >
                {card.label}
              </span>
              {card.highlight && (
                <span className="inline-flex h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />
              )}
            </div>
            <p
              className={`mt-1.5 text-2xl font-bold tabular-nums ${
                card.highlight ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {card.value}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{card.subtext}</p>
          </button>
        );
      })}
    </section>
  );
}
