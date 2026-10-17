import { useQuery } from '@tanstack/react-query';

import { authApi } from '@features/auth/api';
import { useAuth } from '@features/auth/context';

export const currentUserQueryKeys = {
  all: ['auth', 'currentUser'] as const,
};

export const useCurrentUser = () => {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: currentUserQueryKeys.all,
    queryFn: () => authApi.user(),
    enabled: isAuthenticated,
  });
};
