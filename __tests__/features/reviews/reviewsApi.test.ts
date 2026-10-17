import {
  MAX_COMMENT_LENGTH,
  reviewsApi,
  validateReview,
} from '@features/reviews/api';
import { client } from '@api/client';

jest.mock('@api/client', () => ({
  client: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

const mockedGet = client.get as unknown as jest.Mock;
const mockedPost = client.post as unknown as jest.Mock;

describe('validateReview', () => {
  afterEach(() => jest.resetAllMocks());

  it('accepts any integer rating from 1 to 5', () => {
    for (let i = 1; i <= 5; i += 1) {
      expect(validateReview({ rating: i })).toBeNull();
    }
  });

  it('rejects non-integer ratings', () => {
    expect(validateReview({ rating: 3.5 })).toMatch(/whole number/i);
  });

  it('rejects ratings outside 1..5', () => {
    expect(validateReview({ rating: 0 })).toMatch(/between/i);
    expect(validateReview({ rating: 6 })).toMatch(/between/i);
    expect(validateReview({ rating: -1 })).toMatch(/between/i);
  });

  it('rejects comments over MAX_COMMENT_LENGTH', () => {
    const long = 'a'.repeat(MAX_COMMENT_LENGTH + 1);
    expect(validateReview({ rating: 5, comment: long })).toMatch(/longer/i);
  });

  it('accepts a comment exactly at the limit', () => {
    const atLimit = 'a'.repeat(MAX_COMMENT_LENGTH);
    expect(validateReview({ rating: 5, comment: atLimit })).toBeNull();
  });

  it('accepts a rating with no comment', () => {
    expect(validateReview({ rating: 4 })).toBeNull();
  });
});

describe('reviewsApi.getMyReviewForRequest', () => {
  afterEach(() => jest.resetAllMocks());

  it('returns null when the backend responds with no review', async () => {
    mockedGet.mockResolvedValueOnce({
      data: { success: true, data: null },
    });
    const result = await reviewsApi.getMyReviewForRequest(42);
    expect(result).toBeNull();
    expect(mockedGet).toHaveBeenCalledWith(
      '/reviews/mine/service-requests/42',
    );
  });

  it('unwraps the envelope when a review exists', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 7,
          service_request_id: 42,
          rating: 5,
          comment: 'Great',
          author: { id: 1, name: 'Sam', role: 'customer' },
          subject: { id: 2, name: 'Ayesha', role: 'provider' },
          created_at: '2026-07-25T10:00:00Z',
        },
      },
    });
    const result = await reviewsApi.getMyReviewForRequest(42);
    expect(result?.id).toBe(7);
    expect(result?.rating).toBe(5);
  });
});

describe('reviewsApi.create', () => {
  afterEach(() => jest.resetAllMocks());

  it('rejects invalid payloads before hitting the network', async () => {
    await expect(
      reviewsApi.create({ service_request_id: 1, rating: 0 }),
    ).rejects.toThrow(/between/i);
    expect(mockedPost).not.toHaveBeenCalled();
  });

  it('POSTs valid payloads and returns the created review', async () => {
    mockedPost.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 99,
          service_request_id: 1,
          rating: 4,
          comment: 'Good',
          author: { id: 5, name: 'S', role: 'customer' },
          subject: { id: 6, name: 'P', role: 'provider' },
          created_at: '2026-07-25T00:00:00Z',
        },
      },
    });
    const result = await reviewsApi.create({
      service_request_id: 1,
      rating: 4,
      comment: 'Good',
    });
    expect(mockedPost).toHaveBeenCalledWith('/reviews', {
      service_request_id: 1,
      rating: 4,
      comment: 'Good',
    });
    expect(result.id).toBe(99);
  });
});

describe('reviewsApi.listForProvider', () => {
  afterEach(() => jest.resetAllMocks());

  it('normalizes a Laravel paginator envelope', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          data: [{ id: 1 }, { id: 2 }],
          meta: {
            current_page: 1,
            last_page: 3,
            per_page: 10,
            total: 25,
          },
        },
      },
    });
    const result = await reviewsApi.listForProvider(9);
    expect(result.data).toHaveLength(2);
    expect(result.meta.total).toBe(25);
    expect(result.meta.last_page).toBe(3);
  });

  it('handles an empty response without throwing', async () => {
    mockedGet.mockResolvedValueOnce({ data: null });
    const result = await reviewsApi.listForProvider(9);
    expect(result.data).toEqual([]);
    expect(result.meta.total).toBe(0);
  });
});

describe('reviewsApi.getProviderSummary', () => {
  afterEach(() => jest.resetAllMocks());

  it('unwraps the summary payload', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          average: 4.3,
          total: 127,
          breakdown: { '1': 2, '2': 5, '3': 10, '4': 40, '5': 70 },
        },
      },
    });
    const summary = await reviewsApi.getProviderSummary(9);
    expect(summary.average).toBe(4.3);
    expect(summary.total).toBe(127);
    expect(summary.breakdown['5']).toBe(70);
  });
});
