import { client } from './client';

export interface AppBannerItem {
  id: number;
  title: string | null;
  image_url: string;
  sort_order: number;
}

interface AppBannersResponse {
  success?: boolean;
  data?: AppBannerItem[];
}

/**
 * Fetch the active dashboard slider banners managed from Web Admin ->
 * "App Slider Banners". Public endpoint (no auth required); the dashboard
 * falls back to its built-in default banners whenever this returns an
 * empty list or fails offline.
 */
export const bannersApi = {
  list: async (): Promise<AppBannerItem[]> => {
    const res = await client.get<AppBannersResponse>('/app-banners');
    const items = res.data?.data;
    return Array.isArray(items) ? items : [];
  },
};
