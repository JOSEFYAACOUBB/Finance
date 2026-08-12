import { QueryClient } from '@tanstack/react-query';

// Shared singleton QueryClient used across the whole app.
// staleTime defaults to 2 minutes — overridable per query.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,   // 2 min before background refetch
      retry: 1,
    },
  },
});

export default queryClient;
