import { useState, type FormEvent } from 'react';
import type { CoordinatorDto } from '@vot/shared';
import { useCoordinatorsQuery, useLoginMutation } from '../hooks/useSession';

export function LoginPage() {
  const coordinatorsQuery = useCoordinatorsQuery(true);
  const loginMutation = useLoginMutation();
  const [selectedUsername, setSelectedUsername] = useState<string>('');

  const coordinators: CoordinatorDto[] = coordinatorsQuery.data ?? [];
  const activeUsername = selectedUsername || coordinators[0]?.username || '';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!activeUsername || loginMutation.isPending) {
      return;
    }
    loginMutation.mutate(activeUsername);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="mx-auto h-11 w-11 rounded-xl bg-brand-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
          VO
        </div>
        <h1 className="mt-4 text-center text-2xl font-bold tracking-tight text-slate-900">
          Vendor Onboarding Tracker
        </h1>
        <p className="mt-1.5 text-center text-sm text-slate-600">
          Regional Operations Workspace · Sign in as an Ops Coordinator
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 shadow-sm ring-1 ring-slate-200 rounded-xl sm:px-8">
          {coordinatorsQuery.isLoading ? (
            <p className="text-sm text-slate-500 text-center py-6" role="status">
              Loading coordinator accounts...
            </p>
          ) : coordinatorsQuery.isError ? (
            <div
              className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-800"
              role="alert"
            >
              <p className="font-medium">Unable to reach the onboarding API.</p>
              <p className="mt-1 text-red-700">
                {coordinatorsQuery.error instanceof Error
                  ? coordinatorsQuery.error.message
                  : 'Please ensure the API server is running.'}
              </p>
              <button
                type="button"
                onClick={() => void coordinatorsQuery.refetch()}
                className="mt-3 text-xs font-semibold text-red-800 underline hover:text-red-900"
              >
                Retry connection
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <fieldset>
                <legend className="block text-sm font-medium text-slate-700 mb-2.5">
                  Select your coordinator profile
                </legend>
                <div className="space-y-2.5">
                  {coordinators.map((coord) => {
                    const isSelected = activeUsername === coord.username;
                    return (
                      <label
                        key={coord.id}
                        className={`flex items-center justify-between p-3.5 rounded-lg border cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="coordinator"
                            value={coord.username}
                            checked={isSelected}
                            onChange={() => setSelectedUsername(coord.username)}
                            className="h-4 w-4 text-brand-600 focus:ring-brand-500 border-slate-300"
                          />
                          <span>
                            <span className="block text-sm font-semibold text-slate-900">
                              {coord.name}
                            </span>
                            <span className="block text-xs text-slate-500">
                              @{coord.username} · Ops Coordinator
                            </span>
                          </span>
                        </span>
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                          {coord.name.slice(0, 1).toUpperCase()}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {loginMutation.isError && (
                <div
                  className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700"
                  role="alert"
                >
                  {loginMutation.error instanceof Error
                    ? loginMutation.error.message
                    : 'Sign-in failed. Please try again.'}
                </div>
              )}

              <button
                type="submit"
                disabled={!activeUsername || loginMutation.isPending}
                className="w-full flex justify-center items-center py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loginMutation.isPending ? 'Signing in...' : 'Continue to Workspace'}
              </button>

              <p className="text-xs text-slate-500 text-center leading-relaxed">
                Demo mode: seeded coordinator accounts establish a server-side HTTP-only session so
                every stage update is attributed accurately.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
