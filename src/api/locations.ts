import { client } from './client';

export interface GeoOption {
  id: number;
  name: string;
  bn_name?: string | null;
}

export interface ServiceAreaOption {
  id: number;
  name: string;
}

export interface ProviderLocationLike {
  location_label?: string | null;
  division_name?: string | null;
  district_name?: string | null;
  upazila_name?: string | null;
  division?: { id?: number; name?: string | null; bn_name?: string | null } | null;
  district?: { id?: number; name?: string | null; bn_name?: string | null } | null;
  upazila?: { id?: number; name?: string | null; bn_name?: string | null } | null;
}

/**
 * Format a provider's hierarchical Bangladesh location into a compact
 * display string: "Dhaka, Shariatpur, Palong" (Division, District, Thana).
 * Falls back cleanly to whatever levels are populated (e.g. "Dhaka, Savar").
 */
export function formatProviderLocation(
  source?: ProviderLocationLike | null,
  preferBangla = false,
): string | null {
  if (!source) return null;

  const pick = (node?: { name?: string | null; bn_name?: string | null } | null): string | null => {
    if (!node) return null;
    if (preferBangla && node.bn_name?.trim()) return node.bn_name.trim();
    return node.name?.trim() || node.bn_name?.trim() || null;
  };

  const parts = [
    pick(source.division) ?? source.division_name?.trim() ?? null,
    pick(source.district) ?? source.district_name?.trim() ?? null,
    pick(source.upazila) ?? source.upazila_name?.trim() ?? null,
  ].filter((p): p is string => Boolean(p));

  if (parts.length > 0) {
    return parts.join(', ');
  }

  return source.location_label?.trim() || null;
}

/**
 * Public Bangladesh hierarchical location API (Division -> District -> Upazila/Thana).
 * Matches `routes/api.php` `/api/locations/*` — requires no auth token so
 * self-registration screens can populate dropdowns before login.
 */
export const locationsApi = {
  getDivisions: async (): Promise<GeoOption[]> => {
    const res = await client.get<GeoOption[]>('/locations/divisions');
    return Array.isArray(res.data) ? res.data : [];
  },

  getDistricts: async (divisionId: number): Promise<GeoOption[]> => {
    const res = await client.get<GeoOption[]>(`/locations/districts/${divisionId}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  getUpazilas: async (districtId: number): Promise<GeoOption[]> => {
    const res = await client.get<GeoOption[]>(`/locations/upazilas/${districtId}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  getServiceAreas: async (): Promise<ServiceAreaOption[]> => {
    const res = await client.get<{ success?: boolean; data?: ServiceAreaOption[] } | ServiceAreaOption[]>(
      '/service-areas',
    );
    if (Array.isArray(res.data)) {
      return res.data;
    }
    return Array.isArray(res.data?.data) ? res.data.data : [];
  },
};
