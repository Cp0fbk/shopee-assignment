import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchCurrentSession,
  fetchSeededCoordinators,
  loginAsCoordinator,
  logoutSession,
} from '../api';

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;
export const AUTH_USERS_QUERY_KEY = ['auth', 'users'] as const;

export function useCurrentCoordinatorQuery() {
  return useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: fetchCurrentSession,
    retry: false,
    staleTime: 60_000,
  });
}

export function useCoordinatorsQuery(enabled: boolean) {
  return useQuery({
    queryKey: AUTH_USERS_QUERY_KEY,
    queryFn: fetchSeededCoordinators,
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => loginAsCoordinator({ username }),
    onSuccess: (coordinator) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, coordinator);
      void queryClient.invalidateQueries({ queryKey: ['vendors'] });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logoutSession,
    onSuccess: () => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: ['vendors'] });
    },
  });
}
