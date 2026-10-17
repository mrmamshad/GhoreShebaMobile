import { client } from './client';
import type { ApiListResponse, ApiMeta } from '@app-types/api';

export interface HospitalClinic {
  id: number;
  name: string;
  division_id?: number;
  district_id?: number;
  upazila_id?: number;
  contact_person_name: string;
  contact_person_mobile: string;
  clinic_mobile: string;
}

export interface ListHospitalClinicsParams {
  search?: string;
  page?: number;
  per_page?: number;
}

/**
 * The hospital-clinics endpoint has been observed returning several shapes
 * across environments (nested envelope, direct paginator, or bare array).
 * This helper normalizes all of them into a stable ApiListResponse<T>.
 */
function normalizeListResponse(
  raw: unknown,
  fallbackPerPage: number,
): ApiListResponse<HospitalClinic> {
  const emptyMeta: ApiMeta = {
    current_page: 1,
    last_page: 1,
    per_page: fallbackPerPage,
    total: 0,
  };

  if (raw === null || raw === undefined) {
    return { data: [], meta: emptyMeta };
  }

  // Bare array response: [{...}, {...}]
  if (Array.isArray(raw)) {
    return {
      data: raw as HospitalClinic[],
      meta: { ...emptyMeta, total: raw.length, per_page: raw.length || fallbackPerPage },
    };
  }

  if (typeof raw !== 'object') {
    return { data: [], meta: emptyMeta };
  }

  const record = raw as Record<string, unknown>;

  // Envelope: { success, data: { data: [...], meta: {...} } }
  if (record.data && typeof record.data === 'object' && !Array.isArray(record.data)) {
    const inner = record.data as Record<string, unknown>;
    if (Array.isArray(inner.data)) {
      return {
        data: inner.data as HospitalClinic[],
        meta: buildMeta(inner, fallbackPerPage, (inner.data as unknown[]).length),
      };
    }
  }

  // Laravel paginator directly: { data: [...], meta: {...}, links: {...} }
  if (Array.isArray(record.data)) {
    return {
      data: record.data as HospitalClinic[],
      meta: buildMeta(record, fallbackPerPage, record.data.length),
    };
  }

  return { data: [], meta: emptyMeta };
}

function buildMeta(
  source: Record<string, unknown>,
  fallbackPerPage: number,
  fallbackCount: number,
): ApiMeta {
  const meta = (source.meta as Record<string, unknown> | undefined) ?? source;

  const currentPage = toNumber(meta.current_page) ?? toNumber(source.current_page) ?? 1;
  const lastPage = toNumber(meta.last_page) ?? toNumber(source.last_page) ?? currentPage;
  const perPage =
    toNumber(meta.per_page) ??
    toNumber(source.per_page) ??
    fallbackPerPage;
  const total =
    toNumber(meta.total) ??
    toNumber(source.total) ??
    fallbackCount;

  return {
    current_page: currentPage,
    last_page: lastPage,
    per_page: perPage,
    total,
  };
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) {
    return Number(value);
  }
  return null;
}

export const hospitalClinicsApi = {
  list: async (
    params: ListHospitalClinicsParams = {},
  ): Promise<ApiListResponse<HospitalClinic>> => {
    const perPage = params.per_page ?? 15;
    const res = await client.get('/hospital-clinics', {
      params: {
        search: params.search,
        page: params.page,
        per_page: perPage,
      },
    });
    return normalizeListResponse(res.data, perPage);
  },
};
