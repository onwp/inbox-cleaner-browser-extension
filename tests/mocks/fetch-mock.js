// Fetch mock for Gmail API testing

import { mockGmailData, getMockThreads, getMockThread } from './gmail-data.js';

// Store for request history
let requestHistory = [];

// Configuration
let mockConfig = {
  shouldFail: false,
  failureCode: 500,
  failureMessage: 'Internal Server Error',
  networkError: false,
  tokenExpired: false,
  rateLimited: false,
  delay: 0
};

// Parse Gmail API endpoint
function parseGmailEndpoint(url) {
  const baseUrl = 'https://www.googleapis.com/gmail/v1/users/me';

  if (!url.startsWith(baseUrl)) {
    return null;
  }

  const path = url.slice(baseUrl.length);
  const [pathPart, queryString] = path.split('?');
  const params = queryString ? Object.fromEntries(new URLSearchParams(queryString)) : {};

  // Profile
  if (pathPart === '/profile') {
    return { type: 'profile', params };
  }

  // Threads list/search
  if (pathPart === '/threads') {
    return { type: 'threads', params };
  }

  // Single thread
  const threadMatch = pathPart.match(/^\/threads\/([^/]+)$/);
  if (threadMatch) {
    return { type: 'thread', threadId: threadMatch[1], params };
  }

  // Trash thread
  const trashMatch = pathPart.match(/^\/threads\/([^/]+)\/trash$/);
  if (trashMatch) {
    return { type: 'trash', threadId: trashMatch[1], params };
  }

  return null;
}

// Create mock response
function createMockResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    json: () => Promise.resolve(data),
    text: () => Promise.resolve(JSON.stringify(data))
  };
}

// Main mock fetch function
export async function mockFetch(url, options = {}) {
  // Record request
  requestHistory.push({
    url,
    method: options.method || 'GET',
    headers: options.headers,
    body: options.body,
    timestamp: Date.now()
  });

  // Simulate delay
  if (mockConfig.delay > 0) {
    await new Promise(resolve => setTimeout(resolve, mockConfig.delay));
  }

  // Simulate network error
  if (mockConfig.networkError) {
    throw new Error('Network error');
  }

  // Simulate token expiry (401)
  if (mockConfig.tokenExpired) {
    mockConfig.tokenExpired = false; // Reset after one failure
    return createMockResponse({ error: { message: 'Token expired' } }, 401);
  }

  // Simulate rate limiting
  if (mockConfig.rateLimited) {
    return createMockResponse({ error: { message: 'Rate limit exceeded' } }, 429);
  }

  // Simulate generic failure
  if (mockConfig.shouldFail) {
    return createMockResponse(
      { error: { message: mockConfig.failureMessage } },
      mockConfig.failureCode
    );
  }

  // Parse endpoint
  const endpoint = parseGmailEndpoint(url);

  if (!endpoint) {
    return createMockResponse({ error: { message: 'Unknown endpoint' } }, 404);
  }

  // Handle different endpoints
  switch (endpoint.type) {
    case 'profile':
      return createMockResponse(mockGmailData.profile);

    case 'threads': {
      const query = endpoint.params.q || '';
      const maxResults = parseInt(endpoint.params.maxResults) || 100;
      const threads = getMockThreads(query, maxResults);

      return createMockResponse({
        threads: threads.map(t => ({ id: t.id, snippet: t.snippet })),
        resultSizeEstimate: threads.length
      });
    }

    case 'thread': {
      const thread = getMockThread(endpoint.threadId);
      if (!thread) {
        return createMockResponse({ error: { message: 'Thread not found' } }, 404);
      }
      return createMockResponse(thread);
    }

    case 'trash': {
      if (options.method !== 'POST') {
        return createMockResponse({ error: { message: 'Method not allowed' } }, 405);
      }
      const thread = getMockThread(endpoint.threadId);
      if (!thread) {
        return createMockResponse({ error: { message: 'Thread not found' } }, 404);
      }
      return createMockResponse({ ...thread, labelIds: ['TRASH'] });
    }

    default:
      return createMockResponse({ error: { message: 'Not implemented' } }, 501);
  }
}

// Configuration helpers
export function setMockConfig(config) {
  Object.assign(mockConfig, config);
}

export function setMockFailure(shouldFail, code = 500, message = 'Internal Server Error') {
  mockConfig.shouldFail = shouldFail;
  mockConfig.failureCode = code;
  mockConfig.failureMessage = message;
}

export function setNetworkError(enabled) {
  mockConfig.networkError = enabled;
}

export function setTokenExpired(expired) {
  mockConfig.tokenExpired = expired;
}

export function setRateLimited(limited) {
  mockConfig.rateLimited = limited;
}

export function setDelay(ms) {
  mockConfig.delay = ms;
}

export function getRequestHistory() {
  return [...requestHistory];
}

export function clearRequestHistory() {
  requestHistory = [];
}

export function getLastRequest() {
  return requestHistory[requestHistory.length - 1];
}

export function resetFetchMock() {
  requestHistory = [];
  mockConfig = {
    shouldFail: false,
    failureCode: 500,
    failureMessage: 'Internal Server Error',
    networkError: false,
    tokenExpired: false,
    rateLimited: false,
    delay: 0
  };
}

export default mockFetch;
