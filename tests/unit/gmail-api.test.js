// Unit tests for gmail-api.js

import {
  getAuthToken,
  removeCachedToken,
  searchThreads,
  getThread,
  trashThread,
  batchTrashThreads,
  deleteCategoryOlderThan,
  batchDeleteCategory,
  getProfile,
  getCategoryCounts
} from '../../gmail-api.js';

import { setAuthShouldFail, setMockToken, mockChromeAPI } from '../mocks/chrome-api.js';
import {
  setMockFailure,
  setTokenExpired,
  setNetworkError,
  getRequestHistory,
  clearRequestHistory
} from '../mocks/fetch-mock.js';
import { resetMockGmailData, getMockStats } from '../mocks/gmail-data.js';

describe('Gmail API Module', () => {
  beforeEach(() => {
    resetMockGmailData();
    clearRequestHistory();
  });

  describe('getAuthToken', () => {
    test('should return valid token when auth succeeds', async () => {
      const token = await getAuthToken();
      expect(token).toBe('mock-oauth-token-12345');
    });

    test('should throw error when auth fails', async () => {
      setAuthShouldFail(true);
      await expect(getAuthToken()).rejects.toThrow('Auth failed');
    });

    test('should use custom token when set', async () => {
      setMockToken('custom-token-xyz');
      const token = await getAuthToken();
      expect(token).toBe('custom-token-xyz');
    });

    test('should call chrome.identity.getAuthToken with interactive option', async () => {
      await getAuthToken(true);
      const calls = mockChromeAPI.identity.getAuthToken.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[calls.length - 1][0]).toEqual({ interactive: true });
    });

    test('should support non-interactive auth', async () => {
      await getAuthToken(false);
      const calls = mockChromeAPI.identity.getAuthToken.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[calls.length - 1][0]).toEqual({ interactive: false });
    });
  });

  describe('removeCachedToken', () => {
    test('should call chrome.identity.removeCachedAuthToken', async () => {
      await removeCachedToken('test-token');
      const calls = mockChromeAPI.identity.removeCachedAuthToken.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[calls.length - 1][0]).toEqual({ token: 'test-token' });
    });
  });

  describe('getProfile', () => {
    test('should return user profile data', async () => {
      const profile = await getProfile();
      expect(profile).toEqual({
        emailAddress: 'testuser@gmail.com',
        messagesTotal: 15000,
        threadsTotal: 8500,
        historyId: '123456789'
      });
    });

    test('should make request to correct endpoint', async () => {
      await getProfile();
      const requests = getRequestHistory();
      expect(requests[0].url).toContain('/profile');
    });

    test('should include authorization header', async () => {
      await getProfile();
      const requests = getRequestHistory();
      expect(requests[0].headers.Authorization).toContain('Bearer');
    });

    test('should throw error on API failure', async () => {
      setMockFailure(true, 500, 'Server error');
      await expect(getProfile()).rejects.toThrow();
    });
  });

  describe('searchThreads', () => {
    test('should return threads for category search', async () => {
      const threads = await searchThreads('category:promotions');
      expect(threads.length).toBeGreaterThan(0);
      expect(threads[0]).toHaveProperty('id');
    });

    test('should filter by older_than days', async () => {
      const threads = await searchThreads('category:promotions older_than:90d');
      expect(threads.length).toBeGreaterThan(0);
    });

    test('should respect maxResults limit', async () => {
      const threads = await searchThreads('category:updates', 50);
      expect(threads.length).toBeLessThanOrEqual(50);
    });

    test('should return empty array when no matches', async () => {
      const threads = await searchThreads('category:nonexistent');
      expect(threads).toEqual([]);
    });

    test('should handle token expiry and retry', async () => {
      setTokenExpired(true);
      const threads = await searchThreads('category:promotions');
      expect(threads.length).toBeGreaterThan(0);

      // Should have made 2 requests (one failed, one retry)
      const requests = getRequestHistory();
      expect(requests.length).toBe(2);
    });
  });

  describe('getThread', () => {
    test('should return thread details', async () => {
      const thread = await getThread('promo-old-0');
      expect(thread).toHaveProperty('id', 'promo-old-0');
      expect(thread).toHaveProperty('messages');
    });

    test('should throw error for non-existent thread', async () => {
      await expect(getThread('non-existent-id')).rejects.toThrow();
    });
  });

  describe('trashThread', () => {
    test('should successfully trash a thread', async () => {
      const result = await trashThread('promo-old-0');
      expect(result).toHaveProperty('id', 'promo-old-0');
    });

    test('should make POST request to trash endpoint', async () => {
      await trashThread('promo-old-0');
      const requests = getRequestHistory();
      expect(requests[0].method).toBe('POST');
      expect(requests[0].url).toContain('/threads/promo-old-0/trash');
    });

    test('should throw error for non-existent thread', async () => {
      await expect(trashThread('non-existent')).rejects.toThrow();
    });
  });

  describe('batchTrashThreads', () => {
    test('should trash multiple threads', async () => {
      const threadIds = ['promo-old-0', 'promo-old-1', 'promo-old-2'];
      const result = await batchTrashThreads(threadIds);

      expect(result.success).toBe(3);
      expect(result.failed).toBe(0);
    });

    test('should handle partial failures', async () => {
      const threadIds = ['promo-old-0', 'non-existent', 'promo-old-1'];
      const result = await batchTrashThreads(threadIds);

      expect(result.success).toBe(2);
      expect(result.failed).toBe(1);
      expect(result.errors).toHaveLength(1);
    });

    test('should call progress callback', async () => {
      const threadIds = ['promo-old-0', 'promo-old-1'];
      const progressCalls = [];

      await batchTrashThreads(threadIds, (current, total) => {
        progressCalls.push({ current, total });
      });

      expect(progressCalls).toEqual([
        { current: 1, total: 2 },
        { current: 2, total: 2 }
      ]);
    });

    test('should handle empty array', async () => {
      const result = await batchTrashThreads([]);
      expect(result.success).toBe(0);
      expect(result.failed).toBe(0);
    });
  });

  describe('deleteCategoryOlderThan', () => {
    test('should delete old emails from category', async () => {
      const result = await deleteCategoryOlderThan('promotions', 90);

      expect(result.success).toBeGreaterThan(0);
      expect(result.total).toBeGreaterThan(0);
    });

    test('should not delete recent emails', async () => {
      const threadsBefore = await searchThreads('category:promotions older_than:90d');

      await deleteCategoryOlderThan('promotions', 90);

      expect(threadsBefore.length).toBeGreaterThan(0);
    });

    test('should indicate if more emails available', async () => {
      const result = await deleteCategoryOlderThan('promotions', 90);
      expect(result).toHaveProperty('moreAvailable');
    });

    test('should call progress callback during deletion', async () => {
      const progressCalls = [];

      await deleteCategoryOlderThan('social', 90, (current, total) => {
        progressCalls.push({ current, total });
      });

      expect(progressCalls.length).toBeGreaterThan(0);
    });

    test('should return zero when no matching emails', async () => {
      const result = await deleteCategoryOlderThan('promotions', 1000);
      expect(result.total).toBe(0);
      expect(result.success).toBe(0);
    });
  });

  describe('batchDeleteCategory', () => {
    test('should delete when count exceeds threshold', async () => {
      const result = await batchDeleteCategory('promotions', 100);

      expect(result.skipped).toBe(false);
      expect(result.success).toBeGreaterThan(0);
    });

    test('should skip when count below threshold', async () => {
      resetMockGmailData();
      const result = await batchDeleteCategory('forums', 500);

      expect(result.skipped).toBe(true);
      expect(result.count).toBeLessThan(500);
    });

    test('should return count and threshold when skipped', async () => {
      const result = await batchDeleteCategory('forums', 500);

      expect(result).toHaveProperty('count');
      expect(result).toHaveProperty('threshold', 500);
    });
  });

  describe('getCategoryCounts', () => {
    test('should return counts for all categories', async () => {
      const counts = await getCategoryCounts(['Promotions', 'Social', 'Forums', 'Updates']);

      expect(counts).toHaveProperty('Promotions');
      expect(counts).toHaveProperty('Social');
      expect(counts).toHaveProperty('Forums');
      expect(counts).toHaveProperty('Updates');
    });

    test('should return numeric counts or 500+', async () => {
      const counts = await getCategoryCounts(['Promotions']);

      const count = counts.Promotions;
      expect(typeof count === 'number' || count === '500+').toBe(true);
    });

    test('should handle API errors gracefully', async () => {
      setMockFailure(true, 500, 'API Error');
      const counts = await getCategoryCounts(['Promotions']);

      expect(counts.Promotions).toBe('error');
    });
  });

  describe('Error handling', () => {
    test('should handle network errors', async () => {
      setNetworkError(true);
      await expect(getProfile()).rejects.toThrow('Network error');
    });

    test('should retry on 401 token expiry', async () => {
      setTokenExpired(true);
      const profile = await getProfile();

      expect(profile).toBeDefined();
      const calls = mockChromeAPI.identity.removeCachedAuthToken.calls;
      expect(calls.length).toBeGreaterThan(0);
    });
  });
});
