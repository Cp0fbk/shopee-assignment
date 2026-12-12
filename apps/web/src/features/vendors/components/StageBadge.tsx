import { STAGE_LABELS, getStageIndex, type Stage } from '@vot/shared';

const STAGE_STYLES: Readonly<Record<Stage, string>> = {
  CONTRACT_SENT: 'bg-slate-100 text-slate-800 ring-slate-300',
  CONTRACT_SIGNED: 'bg-blue-50 text-blue-800 ring-blue-200',
  KYC_DOCS_RECEIVED: 'bg-purple-50 text-purple-800 ring-purple-200',
  KYC_VERIFIED: 'bg-teal-50 text-teal-800 ring-teal-200',
  ACTIVE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
};

interface StageBadgeProps {
  stage: Stage;
}

export function StageBadge({ stage }: StageBadgeProps) {
  const stepNumber = getStageIndex(stage) + 1;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${STAGE_STYLES[stage]}`}
    >
      <span className="opacity-70 font-normal">{stepNumber}/5</span>
      <span>{STAGE_LABELS[stage]}</span>
    </span>
  );
}
