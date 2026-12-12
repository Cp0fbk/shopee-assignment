import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateVendorStageRequest } from '@vot/shared';
import { ApiClientError } from '../../../lib/api-client';
import { AUTH_ME_QUERY_KEY } from '../../auth/hooks/useSession';
import { fetchVendorHistory, fetchVendors, updateVendorStage } from '../api';

export const VENDORS_QUERY_KEY = ['vendors'] as const;

export function vendorHistoryQueryKey(vendorId: string) {
  return ['vendors', vendorId, 'history'] as const;
}

export interface UseVendorsQueryOptions {
  pauseBackgroundRefetch?: boolean;
}

export function useVendorsQuery(options?: UseVendorsQueryOptions) {
  const paused = options?.pauseBackgroundRefetch ?? false;
  return useQuery({
    queryKey: VENDORS_QUERY_KEY,
    queryFn: fetchVendors,
    refetchInterval: paused ? false : 60_000,
    refetchOnWindowFocus: !paused,
  });
}

export function useVendorHistoryQuery(vendorId: string | null) {
  return useQuery({
    queryKey: vendorId ? vendorHistoryQueryKey(vendorId) : ['vendors', 'none', 'history'],
    queryFn: () => {
      if (!vendorId) {
        throw new Error('vendorId is required');
      }
      return fetchVendorHistory(vendorId);
    },
    enabled: Boolean(vendorId),
  });
}

export interface UpdateStageMutationVariables {
  vendorId: string;
  payload: UpdateVendorStageRequest;
}

export function useUpdateVendorStageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ vendorId, payload }: UpdateStageMutationVariables) =>
      updateVendorStage(vendorId, payload),
    onSuccess: (_updatedVendor, variables) => {
      void queryClient.invalidateQueries({ queryKey: VENDORS_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: vendorHistoryQueryKey(variables.vendorId),
      });
    },
    onError: (error, variables) => {
      if (error instanceof ApiClientError) {
        if (error.code === 'STALE_VERSION') {
          void queryClient.invalidateQueries({ queryKey: VENDORS_QUERY_KEY });
          void queryClient.invalidateQueries({
            queryKey: vendorHistoryQueryKey(variables.vendorId),
          });
        } else if (error.code === 'UNAUTHENTICATED') {
          queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
        }
      }
    },
  });
}
