import { notificationsApi } from '@features/notifications/api/notificationsApi';
import { client } from '@api';

jest.mock('@api', () => ({
  client: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

const mockedGet = client.get as unknown as jest.Mock;
const mockedPost = client.post as unknown as jest.Mock;

const meta = {
  current_page: 1,
  last_page: 3,
  has_more: true,
  total: 45,
  unread_count: 7,
};

describe('notificationsApi.list', () => {
  afterEach(() => jest.resetAllMocks());

  it('uses the default page size and omits the unread filter', async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        success: true,
        data: [{ id: 'n1', title: 'Job assigned' }],
        meta,
      },
    });

    const result = await notificationsApi.list({});

    expect(mockedGet).toHaveBeenCalledWith('/notifications', {
      params: { page: 1, per_page: 20, unread: undefined },
    });
    expect(result.data).toHaveLength(1);
    expect(result.meta).toEqual(meta);
  });

  it('passes page, perPage and the unread flag through', async () => {
    mockedGet.mockResolvedValueOnce({
      data: { success: true, data: [], meta },
    });

    await notificationsApi.list({ page: 2, perPage: 5, unreadOnly: true });

    expect(mockedGet).toHaveBeenCalledWith('/notifications', {
      params: { page: 2, per_page: 5, unread: 1 },
    });
  });

  it('defaults data to an empty array when the payload is missing', async () => {
    mockedGet.mockResolvedValueOnce({ data: { success: true } });

    const result = await notificationsApi.list({});

    expect(result.data).toEqual([]);
  });
});

describe('notificationsApi.unreadCount', () => {
  afterEach(() => jest.resetAllMocks());

  it('returns the unread count from the envelope', async () => {
    mockedGet.mockResolvedValueOnce({
      data: { success: true, data: { count: 12 } },
    });

    await expect(notificationsApi.unreadCount()).resolves.toBe(12);
    expect(mockedGet).toHaveBeenCalledWith('/notifications/unread-count');
  });

  it('falls back to 0 when the count is absent', async () => {
    mockedGet.mockResolvedValueOnce({ data: { success: true, data: {} } });

    await expect(notificationsApi.unreadCount()).resolves.toBe(0);
  });
});

describe('notificationsApi mark-read endpoints', () => {
  afterEach(() => jest.resetAllMocks());

  it('marks a single notification read and returns the new unread count', async () => {
    mockedPost.mockResolvedValueOnce({
      data: { success: true, data: { unread_count: 3 } },
    });

    await expect(notificationsApi.markRead('abc')).resolves.toBe(3);
    expect(mockedPost).toHaveBeenCalledWith('/notifications/abc/read');
  });

  it('returns 0 when markRead omits the unread count', async () => {
    mockedPost.mockResolvedValueOnce({ data: { success: true, data: {} } });

    await expect(notificationsApi.markRead('abc')).resolves.toBe(0);
  });

  it('posts to the mark-all-as-read endpoint', async () => {
    mockedPost.mockResolvedValueOnce({ data: { success: true } });

    await notificationsApi.markAllRead();

    expect(mockedPost).toHaveBeenCalledWith('/notifications/mark-all-as-read');
  });
});
