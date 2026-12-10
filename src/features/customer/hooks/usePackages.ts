import { useQuery } from '@tanstack/react-query';

import { customerApi } from '@features/customer/api';
import type { ListParams } from '@features/customer/api';

export const customerQueryKeys = {
  all: ['customer'] as const,
  packages: (params: ListParams = {}) =>
    ['customer', 'packages', params] as const,
  package: (id: number) => ['customer', 'package', id] as const,
  requests: (params: ListParams = {}) =>
    ['customer', 'requests', params] as const,
  request: (id: number) => ['customer', 'request', id] as const,
  providerProfile: (id: number) =>
    ['customer', 'provider-profile', id] as const,
  visits: (id: number, month: string) =>
    ['customer', 'visits', id, month] as const,
};

export const usePackages = (params: ListParams = {}) =>
  useQuery({
    queryKey: customerQueryKeys.packages(params),
    queryFn: () => customerApi.listPackages(params),
  });

export const usePackage = (id: number | null) =>
  useQuery({
    queryKey: customerQueryKeys.package(id ?? 0),
    queryFn: () => customerApi.getPackage(id as number),
    enabled: id !== null,
  });

export const useMyRequests = (params: ListParams = {}) =>
  useQuery({
    queryKey: customerQueryKeys.requests(params),
    queryFn: () => customerApi.listRequests(params),
  });

export const useMyRequest = (id: number | null) =>
  useQuery({
    queryKey: customerQueryKeys.request(id ?? 0),
    queryFn: () => customerApi.getRequest(id as number),
    enabled: id !== null,
    refetchInterval: query => {
      const status = query.state.data?.status;
      return status === 'active' || status === 'assigned' ? 10000 : false;
    },
  });

export const useProviderProfile = (
  providerId: number | null,
  serviceRequestId?: number,
) =>
  useQuery({
    queryKey: [
      ...customerQueryKeys.providerProfile(providerId ?? 0),
      serviceRequestId ?? 0,
    ],
    queryFn: () =>
      customerApi.getProviderProfile(providerId as number, serviceRequestId),
    enabled: providerId !== null && providerId > 0,
  });

export const useVisits = (serviceRequestId: number | null, month?: string) =>
  useQuery({
    queryKey: customerQueryKeys.visits(serviceRequestId ?? 0, month ?? ''),
    queryFn: () => customerApi.getVisits(serviceRequestId as number, month),
    enabled: serviceRequestId !== null,
  });
