import type {
  UpdateVendorStageRequest,
  UpdateVendorStageResponseDto,
  VendorDto,
  VendorHistoryResponseDto,
  VendorListResponseDto,
} from '@vot/shared';
import { apiRequest } from '../../lib/api-client';

export function fetchVendors(): Promise<VendorListResponseDto> {
  return apiRequest<VendorListResponseDto>('/api/vendors');
}

export async function updateVendorStage(
  vendorId: string,
  payload: UpdateVendorStageRequest,
): Promise<VendorDto> {
  const data = await apiRequest<UpdateVendorStageResponseDto>(
    `/api/vendors/${encodeURIComponent(vendorId)}/stage`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return data.vendor;
}

export function fetchVendorHistory(vendorId: string): Promise<VendorHistoryResponseDto> {
  return apiRequest<VendorHistoryResponseDto>(
    `/api/vendors/${encodeURIComponent(vendorId)}/history`,
  );
}
