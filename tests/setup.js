// Test setup - Chrome API mocks

import { mockChromeAPI, resetMocks } from './mocks/chrome-api.js';
import { mockFetch, resetFetchMock } from './mocks/fetch-mock.js';

// Setup Chrome API mock
global.chrome = mockChromeAPI;

// Setup fetch mock
global.fetch = mockFetch;

// Reset mocks before each test
beforeEach(() => {
  resetMocks();
  resetFetchMock();
});
