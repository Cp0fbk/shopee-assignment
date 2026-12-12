import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginPage } from './features/auth/components/LoginPage';
import { AUTH_ME_QUERY_KEY, useCurrentCoordinatorQuery } from './features/auth/hooks/useSession';
import { VendorsPage } from './features/vendors/components/VendorsPage';
import { ApiClientError } from './lib/api-client';

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      if (error instanceof ApiClientError && error.status === 401) {
        queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      }
    },
  }),
  mutationCache: new MutationCache({
    onError: (error) => {
      if (error instanceof ApiClientError && error.status === 401) {
        queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      }
    },
  }),
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      retry: (failureCount, error) =>
        !(error instanceof ApiClientError && error.status < 500) && failureCount < 1,
    },
  },
});

function WorkspaceGate() {
  const sessionQuery = useCurrentCoordinatorQuery();

  if (sessionQuery.isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center" role="status">
        <p className="text-sm text-slate-500">Checking coordinator session...</p>
      </div>
    );
  }

  if (!sessionQuery.data) {
    return <LoginPage />;
  }

  return <VendorsPage coordinator={sessionQuery.data} />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WorkspaceGate />
    </QueryClientProvider>
  );
}
