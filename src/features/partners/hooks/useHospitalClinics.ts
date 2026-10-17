import { useQuery } from '@tanstack/react-query';

import { hospitalClinicsApi } from '@features/partners/api';
import type { HospitalClinic, ListHospitalClinicsParams } from '@features/partners/api';

const PER_PAGE = 15;

export const hospitalClinicsQueryKeys = {
  all: ['hospitalClinics'] as const,
  list: (params: ListHospitalClinicsParams) =>
    [...hospitalClinicsQueryKeys.all, 'list', params] as const,
};

export interface UseHospitalClinicsParams {
  search?: string;
  page?: number;
  perPage?: number;
}

export const useHospitalClinics = ({
  search,
  page = 1,
  perPage = PER_PAGE,
}: UseHospitalClinicsParams) =>
  useQuery({
    queryKey: hospitalClinicsQueryKeys.list({
      search: search || undefined,
      page,
      per_page: perPage,
    }),
    queryFn: () =>
      hospitalClinicsApi.list({
        search: search || undefined,
        page,
        per_page: perPage,
      }),
  });

export type { HospitalClinic };
