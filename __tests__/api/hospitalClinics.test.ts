import { hospitalClinicsApi } from '@api/hospitalClinics';
import { client } from '@api/client';

jest.mock('@api/client', () => ({
  client: { get: jest.fn() },
}));

const mockedGet = client.get as unknown as jest.Mock;

describe('hospitalClinicsApi.list response normalization', () => {
  afterEach(() => {
    jest.resetAllMocks();
  });

  it('handles wrapped envelope { success, data: { data, meta } }', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          data: [{ id: 1, name: 'A' }],
          meta: {
            current_page: 2,
            last_page: 5,
            per_page: 15,
            total: 70,
          },
        },
      },
    });

    const result = await hospitalClinicsApi.list({ page: 2 });
    expect(result.data).toHaveLength(1);
    expect(result.meta.last_page).toBe(5);
    expect(result.meta.total).toBe(70);
  });

  it('handles Laravel paginator directly { data, meta }', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        data: [{ id: 1 }, { id: 2 }],
        meta: { current_page: 1, last_page: 3, per_page: 15, total: 40 },
      },
    });

    const result = await hospitalClinicsApi.list();
    expect(result.data).toHaveLength(2);
    expect(result.meta.last_page).toBe(3);
  });

  it('handles bare array response', async () => {
    mockedGet.mockResolvedValueOnce({
      data: [{ id: 1 }, { id: 2 }, { id: 3 }],
    });

    const result = await hospitalClinicsApi.list();
    expect(result.data).toHaveLength(3);
    expect(result.meta.total).toBe(3);
    expect(result.meta.last_page).toBe(1);
  });

  it('handles null / undefined without throwing', async () => {
    mockedGet.mockResolvedValueOnce({ data: null });
    const result = await hospitalClinicsApi.list();
    expect(result.data).toEqual([]);
    expect(result.meta.last_page).toBe(1);
    expect(result.meta.total).toBe(0);
  });

  it('handles flat paginator { data, current_page, last_page, ... } without nested meta', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        data: [{ id: 1 }],
        current_page: 1,
        last_page: 4,
        per_page: 10,
        total: 40,
      },
    });

    const result = await hospitalClinicsApi.list();
    expect(result.meta.last_page).toBe(4);
    expect(result.meta.total).toBe(40);
  });
});
