export const STAGES = [
  'CONTRACT_SENT',
  'CONTRACT_SIGNED',
  'KYC_DOCS_RECEIVED',
  'KYC_VERIFIED',
  'ACTIVE',
] as const;

export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Readonly<Record<Stage, string>> = {
  CONTRACT_SENT: 'Contract Sent',
  CONTRACT_SIGNED: 'Contract Signed',
  KYC_DOCS_RECEIVED: 'KYC Docs Received',
  KYC_VERIFIED: 'KYC Verified',
  ACTIVE: 'Active',
};

export const STAGE_DESCRIPTIONS: Readonly<Record<Stage, string>> = {
  CONTRACT_SENT: 'Deal agreed by Sales PIC; awaiting vendor signature.',
  CONTRACT_SIGNED: 'Contract signed; awaiting KYC business & ID documents.',
  KYC_DOCS_RECEIVED: 'KYC documents received; pending Compliance verification.',
  KYC_VERIFIED: 'Compliance approved KYC; awaiting final internal activation.',
  ACTIVE: 'Vendor activated and operating in region.',
};

const STAGE_INDEX_MAP = new Map<Stage, number>(STAGES.map((stage, index) => [stage, index]));

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && STAGE_INDEX_MAP.has(value as Stage);
}

export function getStageIndex(stage: Stage): number {
  const index = STAGE_INDEX_MAP.get(stage);
  if (index === undefined) {
    throw new Error(`Unknown stage: ${String(stage)}`);
  }
  return index;
}
