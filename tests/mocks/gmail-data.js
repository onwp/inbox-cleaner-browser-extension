// Mock Gmail data for testing

// User profile
export const mockGmailData = {
  profile: {
    emailAddress: 'testuser@gmail.com',
    messagesTotal: 15000,
    threadsTotal: 8500,
    historyId: '123456789'
  }
};

// Helper to generate date X days ago
function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.getTime();
}

// Mock threads database
const mockThreadsDB = [
  // Promotions - old (100+ days)
  ...Array.from({ length: 150 }, (_, i) => ({
    id: `promo-old-${i}`,
    category: 'promotions',
    snippet: `Old promotional email ${i} - Special offer!`,
    lastMessageDate: daysAgo(100 + i),
    labels: ['CATEGORY_PROMOTIONS', 'INBOX']
  })),

  // Promotions - recent (< 90 days)
  ...Array.from({ length: 50 }, (_, i) => ({
    id: `promo-new-${i}`,
    category: 'promotions',
    snippet: `Recent promotional email ${i} - Limited time!`,
    lastMessageDate: daysAgo(30 + i),
    labels: ['CATEGORY_PROMOTIONS', 'INBOX']
  })),

  // Social - old (100+ days)
  ...Array.from({ length: 120 }, (_, i) => ({
    id: `social-old-${i}`,
    category: 'social',
    snippet: `Old social notification ${i} - Someone liked your post`,
    lastMessageDate: daysAgo(100 + i),
    labels: ['CATEGORY_SOCIAL', 'INBOX']
  })),

  // Social - recent
  ...Array.from({ length: 40 }, (_, i) => ({
    id: `social-new-${i}`,
    category: 'social',
    snippet: `Recent social notification ${i} - New follower`,
    lastMessageDate: daysAgo(20 + i),
    labels: ['CATEGORY_SOCIAL', 'INBOX']
  })),

  // Forums - old
  ...Array.from({ length: 80 }, (_, i) => ({
    id: `forum-old-${i}`,
    category: 'forums',
    snippet: `Old forum digest ${i} - Weekly summary`,
    lastMessageDate: daysAgo(95 + i),
    labels: ['CATEGORY_FORUMS', 'INBOX']
  })),

  // Forums - recent
  ...Array.from({ length: 30 }, (_, i) => ({
    id: `forum-new-${i}`,
    category: 'forums',
    snippet: `Recent forum post ${i} - New reply`,
    lastMessageDate: daysAgo(10 + i),
    labels: ['CATEGORY_FORUMS', 'INBOX']
  })),

  // Updates - old
  ...Array.from({ length: 200 }, (_, i) => ({
    id: `update-old-${i}`,
    category: 'updates',
    snippet: `Old update notification ${i} - Your order shipped`,
    lastMessageDate: daysAgo(100 + i),
    labels: ['CATEGORY_UPDATES', 'INBOX']
  })),

  // Updates - recent
  ...Array.from({ length: 60 }, (_, i) => ({
    id: `update-new-${i}`,
    category: 'updates',
    snippet: `Recent update ${i} - Account activity`,
    lastMessageDate: daysAgo(15 + i),
    labels: ['CATEGORY_UPDATES', 'INBOX']
  })),

  // Primary (not categorized) - should not be deleted
  ...Array.from({ length: 100 }, (_, i) => ({
    id: `primary-${i}`,
    category: 'primary',
    snippet: `Important email ${i} - Personal message`,
    lastMessageDate: daysAgo(200 + i),
    labels: ['CATEGORY_PERSONAL', 'INBOX']
  }))
];

// Track trashed threads
let trashedThreadIds = new Set();

// Parse search query to filter threads
function parseQuery(query) {
  const filters = {};

  // Parse category
  const categoryMatch = query.match(/category:(\w+)/i);
  if (categoryMatch) {
    filters.category = categoryMatch[1].toLowerCase();
  }

  // Parse older_than
  const olderMatch = query.match(/older_than:(\d+)d/i);
  if (olderMatch) {
    filters.olderThanDays = parseInt(olderMatch[1]);
  }

  return filters;
}

// Get threads matching a query
export function getMockThreads(query, maxResults = 100) {
  const filters = parseQuery(query);
  const now = Date.now();

  let threads = mockThreadsDB.filter(thread => {
    // Skip trashed threads
    if (trashedThreadIds.has(thread.id)) {
      return false;
    }

    // Filter by category
    if (filters.category && thread.category !== filters.category) {
      return false;
    }

    // Filter by age
    if (filters.olderThanDays) {
      const ageInDays = (now - thread.lastMessageDate) / (1000 * 60 * 60 * 24);
      if (ageInDays < filters.olderThanDays) {
        return false;
      }
    }

    return true;
  });

  // Return up to maxResults
  return threads.slice(0, maxResults);
}

// Get a specific thread by ID
export function getMockThread(threadId) {
  const thread = mockThreadsDB.find(t => t.id === threadId);

  if (!thread) {
    return null;
  }

  // Return full thread format
  return {
    id: thread.id,
    historyId: '123456',
    snippet: thread.snippet,
    messages: [
      {
        id: `${thread.id}-msg-1`,
        threadId: thread.id,
        labelIds: thread.labels,
        snippet: thread.snippet,
        internalDate: String(thread.lastMessageDate),
        payload: {
          headers: [
            { name: 'Date', value: new Date(thread.lastMessageDate).toUTCString() },
            { name: 'Subject', value: thread.snippet },
            { name: 'From', value: 'sender@example.com' }
          ]
        }
      }
    ]
  };
}

// Mark thread as trashed
export function trashMockThread(threadId) {
  trashedThreadIds.add(threadId);
}

// Get count of threads by category
export function getMockCategoryCount(category) {
  return mockThreadsDB.filter(t =>
    t.category === category.toLowerCase() && !trashedThreadIds.has(t.id)
  ).length;
}

// Get statistics
export function getMockStats() {
  const stats = {
    total: mockThreadsDB.length,
    trashed: trashedThreadIds.size,
    byCategory: {}
  };

  ['promotions', 'social', 'forums', 'updates', 'primary'].forEach(cat => {
    const threads = mockThreadsDB.filter(t => t.category === cat);
    stats.byCategory[cat] = {
      total: threads.length,
      trashed: threads.filter(t => trashedThreadIds.has(t.id)).length,
      remaining: threads.filter(t => !trashedThreadIds.has(t.id)).length
    };
  });

  return stats;
}

// Reset mock data (for tests)
export function resetMockGmailData() {
  trashedThreadIds = new Set();
}

// Export for direct access in tests
export { mockThreadsDB, trashedThreadIds };
