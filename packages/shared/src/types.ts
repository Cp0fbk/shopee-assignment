import type { Stage } from './stages.js';
import type { AllowedTransition } from './workflow.js';

export interface CoordinatorDto {
  id: string;
  username: string;
  name: string;
}

export interface CoordinatorListResponseDto {
  coordinators: CoordinatorDto[];
}

export interface AuthCoordinatorResponseDto {
  coordinator: CoordinatorDto;
}

export interface VendorDto {
  id: string;
  name: string;
  region: string;
  stage: Stage;
  stageEnteredAt: string;
  daysInStage: number;
  elapsedMs: number;
  isStuck: boolean;
  owner: CoordinatorDto;
  notes: string | null;
  version: number;
  allowedTransitions: readonly AllowedTransition[];
}

export interface VendorListMetaDto {
  now: string;
  stuckThresholdDays: number;
}

export interface VendorListResponseDto {
  vendors: VendorDto[];
  meta: VendorListMetaDto;
}

export interface UpdateVendorStageResponseDto {
  vendor: VendorDto;
}

export interface VendorHistoryEntryDto {
  id: number;
  vendorId: string;
  previousStage: Stage | null;
  newStage: Stage;
  changedBy: CoordinatorDto | null;
  note: string | null;
  changedAt: string;
  isInitialImport: boolean;
}

export interface VendorHistoryResponseDto {
  vendorId: string;
  vendorName: string;
  entries: VendorHistoryEntryDto[];
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'NOT_FOUND'
  | 'STALE_VERSION'
  | 'INVALID_TRANSITION'
  | 'INTERNAL_ERROR';

export interface ApiErrorResponseDto {
  error: {
    code: ApiErrorCode;
    message: string;
  };
}
