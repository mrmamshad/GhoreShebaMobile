import { client } from './client';

export interface ServiceCategory {
  key: string;
  name_en: string;
  name_bn?: string | null;
  sort_order: number;
}

/**
 * Public, admin-managed service categories (active only). No auth needed so
 * the self-registration screen can load them before login.
 */
export const serviceCategoriesApi = {
  list: async (): Promise<ServiceCategory[]> => {
    const res = await client.get<{ data?: ServiceCategory[] } | ServiceCategory[]>(
      '/service-categories',
    );
    if (Array.isArray(res.data)) {
      return res.data;
    }
    return Array.isArray(res.data?.data) ? res.data.data : [];
  },
};
