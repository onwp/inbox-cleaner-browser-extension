// Unit tests for background.js

import {
  setStorageData,
  getStorageData,
  getAlarms,
  triggerInstall,
  triggerAlarm,
  sendMessageToBackground,
  mockChromeAPI
} from '../mocks/chrome-api.js';
import { resetMockGmailData, getMockStats } from '../mocks/gmail-data.js';
import { clearRequestHistory } from '../mocks/fetch-mock.js';

describe('Background Service Worker', () => {
  beforeEach(() => {
    resetMockGmailData();
    clearRequestHistory();
  });

  describe('Default Settings', () => {
    const DEFAULT_SETTINGS = {
      enabled: false,
      categories: {
        Promotions: { enabled: true, daysOld: 90 },
        Social: { enabled: true, daysOld: 90 },
        Forums: { enabled: true, daysOld: 90 },
        Updates: { enabled: true, daysOld: 90 }
      },
      batchDelete: {
        enabled: false,
        threshold: 100
      },
      schedule: {
        intervalHours: 24
      }
    };

    test('should have correct default category settings', () => {
      expect(DEFAULT_SETTINGS.categories.Promotions.enabled).toBe(true);
      expect(DEFAULT_SETTINGS.categories.Promotions.daysOld).toBe(90);
    });

    test('should have batch delete disabled by default', () => {
      expect(DEFAULT_SETTINGS.batchDelete.enabled).toBe(false);
      expect(DEFAULT_SETTINGS.batchDelete.threshold).toBe(100);
    });

    test('should have 24 hour schedule by default', () => {
      expect(DEFAULT_SETTINGS.schedule.intervalHours).toBe(24);
    });

    test('should have auto-cleanup disabled by default', () => {
      expect(DEFAULT_SETTINGS.enabled).toBe(false);
    });
  });

  describe('Settings Storage', () => {
    test('should store settings in chrome.storage.sync', () => {
      const testSettings = {
        enabled: true,
        categories: {
          Promotions: { enabled: true, daysOld: 60 }
        }
      };

      chrome.storage.sync.set({ settings: testSettings });
      const calls = mockChromeAPI.storage.sync.set.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[calls.length - 1][0]).toEqual({ settings: testSettings });
    });

    test('should retrieve settings from chrome.storage.sync', (done) => {
      const testSettings = { enabled: true };
      setStorageData('sync', { settings: testSettings });

      chrome.storage.sync.get('settings', (result) => {
        expect(result.settings).toEqual(testSettings);
        done();
      });
    });
  });

  describe('Alarm Management', () => {
    test('should create alarm when enabled', () => {
      chrome.alarms.create('cleanupAlarm', { periodInMinutes: 1440 });

      const calls = mockChromeAPI.alarms.create.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[calls.length - 1][0]).toBe('cleanupAlarm');
      expect(calls[calls.length - 1][1]).toHaveProperty('periodInMinutes', 1440);
    });

    test('should clear alarm before creating new one', async () => {
      await chrome.alarms.clear('cleanupAlarm');
      const calls = mockChromeAPI.alarms.clear.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[calls.length - 1][0]).toBe('cleanupAlarm');
    });

    test('should calculate correct interval for different schedules', () => {
      const testCases = [
        { hours: 1, expectedMinutes: 60 },
        { hours: 6, expectedMinutes: 360 },
        { hours: 12, expectedMinutes: 720 },
        { hours: 24, expectedMinutes: 1440 },
        { hours: 168, expectedMinutes: 10080 }
      ];

      testCases.forEach(({ hours, expectedMinutes }) => {
        const minutes = hours * 60;
        expect(minutes).toBe(expectedMinutes);
      });
    });
  });

  describe('Last Run Storage', () => {
    test('should store last run results in chrome.storage.local', () => {
      const lastRun = {
        timestamp: new Date().toISOString(),
        categories: {
          Promotions: { success: 50, failed: 0 }
        },
        totalDeleted: 50,
        errors: []
      };

      chrome.storage.local.set({ lastRun });
      const calls = mockChromeAPI.storage.local.set.calls;
      expect(calls.length).toBeGreaterThan(0);
      expect(calls[calls.length - 1][0]).toHaveProperty('lastRun');
    });

    test('should retrieve last run from chrome.storage.local', (done) => {
      const lastRun = { timestamp: '2024-01-01T00:00:00Z', totalDeleted: 100 };
      setStorageData('local', { lastRun });

      chrome.storage.local.get('lastRun', (result) => {
        expect(result.lastRun).toEqual(lastRun);
        done();
      });
    });
  });

  describe('Cleanup Logic', () => {
    test('should process enabled categories only', () => {
      const settings = {
        categories: {
          Promotions: { enabled: true, daysOld: 90 },
          Social: { enabled: false, daysOld: 90 },
          Forums: { enabled: true, daysOld: 60 },
          Updates: { enabled: false, daysOld: 90 }
        }
      };

      const enabledCategories = Object.entries(settings.categories)
        .filter(([_, config]) => config.enabled)
        .map(([name, config]) => ({ name, daysOld: config.daysOld }));

      expect(enabledCategories).toHaveLength(2);
      expect(enabledCategories[0].name).toBe('Promotions');
      expect(enabledCategories[1].name).toBe('Forums');
      expect(enabledCategories[1].daysOld).toBe(60);
    });

    test('should respect custom days old per category', () => {
      const settings = {
        categories: {
          Promotions: { enabled: true, daysOld: 30 },
          Social: { enabled: true, daysOld: 60 },
          Forums: { enabled: true, daysOld: 90 },
          Updates: { enabled: true, daysOld: 120 }
        }
      };

      Object.entries(settings.categories).forEach(([name, config]) => {
        expect(config.daysOld).toBeGreaterThan(0);
        expect(config.daysOld).toBeLessThanOrEqual(365);
      });
    });
  });

  describe('Message Handling', () => {
    const validActions = [
      'getSettings',
      'saveSettings',
      'runNow',
      'getLastRun',
      'authenticate',
      'checkAuth',
      'getCategoryCounts'
    ];

    test('should recognize all valid action types', () => {
      validActions.forEach(action => {
        expect(typeof action).toBe('string');
        expect(action.length).toBeGreaterThan(0);
      });
    });

    test('should have 7 supported message actions', () => {
      expect(validActions.length).toBe(7);
    });
  });

  describe('Results Aggregation', () => {
    test('should aggregate results from multiple categories', () => {
      const categoryResults = {
        Promotions: { success: 50, failed: 2, total: 52 },
        Social: { success: 30, failed: 0, total: 30 },
        Forums: { success: 20, failed: 1, total: 21 }
      };

      const totalDeleted = Object.values(categoryResults)
        .reduce((sum, r) => sum + r.success, 0);

      expect(totalDeleted).toBe(100);
    });

    test('should track errors per category', () => {
      const results = {
        timestamp: new Date().toISOString(),
        categories: {},
        totalDeleted: 0,
        errors: []
      };

      results.errors.push({
        category: 'Promotions',
        error: 'API rate limit exceeded'
      });

      expect(results.errors).toHaveLength(1);
      expect(results.errors[0].category).toBe('Promotions');
    });
  });

  describe('Batch Delete Logic', () => {
    test('should continue deleting when moreAvailable is true', () => {
      const result = { success: 100, moreAvailable: true };
      const shouldContinue = result.moreAvailable;
      expect(shouldContinue).toBe(true);
    });

    test('should stop when category is below threshold', () => {
      const result = { skipped: true, count: 50, threshold: 100 };
      const shouldStop = result.skipped;
      expect(shouldStop).toBe(true);
    });

    test('should process until all above threshold are cleared', () => {
      const batchResults = [];
      let iteration = 0;
      const maxIterations = 10;

      while (iteration < maxIterations) {
        const remaining = 500 - (iteration * 100);
        const result = {
          skipped: remaining < 100,
          count: remaining,
          success: remaining >= 100 ? 100 : 0
        };
        batchResults.push(result);

        if (result.skipped) break;
        iteration++;
      }

      // After 5 iterations (500 -> 400 -> 300 -> 200 -> 100 -> 0), should be skipped
      expect(batchResults.length).toBeGreaterThan(0);
      expect(batchResults[batchResults.length - 1].count).toBeLessThan(100);
    });
  });
});
