// Background script for Inbox Cleaner
// Communicates with content script injected into Gmail

// Default settings
const DEFAULT_SETTINGS = {
  enabled: false,
  categories: {
    Promotions: { enabled: true, daysOld: 90 },
    Social: { enabled: true, daysOld: 90 },
    Forums: { enabled: false, daysOld: 90 },
    Updates: { enabled: false, daysOld: 90 }
  },
  batchDelete: {
    enabled: false,
    threshold: 100
  },
  schedule: {
    intervalHours: 24
  }
};

// Initialize extension
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Inbox Cleaner installed, reason:', details.reason);

  const { settings } = await chrome.storage.sync.get('settings');

  if (!settings) {
    // Fresh install - use defaults
    console.log('Fresh install - setting defaults');
    await chrome.storage.sync.set({ settings: DEFAULT_SETTINGS });
  } else {
    // Update or existing install - merge with new defaults
    console.log('Existing settings found, merging with new defaults');
    const mergedSettings = {
      ...DEFAULT_SETTINGS,
      ...settings,
      categories: {
        ...DEFAULT_SETTINGS.categories,
        ...settings.categories
      }
    };

    // Force Forums and Updates to be disabled by default on update
    if (details.reason === 'update') {
      mergedSettings.categories.Forums = {
        ...mergedSettings.categories.Forums,
        enabled: false
      };
      mergedSettings.categories.Updates = {
        ...mergedSettings.categories.Updates,
        enabled: false
      };
      console.log('Updated: Forums and Updates set to disabled');
    }

    await chrome.storage.sync.set({ settings: mergedSettings });
  }

  // Create alarm for scheduled cleanup
  await setupAlarm();
});

// Handle alarm for scheduled cleanup
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'cleanupAlarm') {
    console.log('Running scheduled cleanup...');
    await runCleanupViaContentScript();
  }
});

// Setup or update the cleanup alarm
async function setupAlarm() {
  const { settings } = await chrome.storage.sync.get('settings');

  // Clear existing alarm
  await chrome.alarms.clear('cleanupAlarm');

  if (settings?.enabled) {
    chrome.alarms.create('cleanupAlarm', {
      periodInMinutes: (settings.schedule?.intervalHours || 24) * 60
    });
    console.log(`Cleanup alarm set for every ${settings.schedule?.intervalHours || 24} hours`);
  }
}

// Find Gmail tab or open one
async function getGmailTab() {
  const tabs = await chrome.tabs.query({ url: 'https://mail.google.com/*' });

  if (tabs.length > 0) {
    return tabs[0];
  }

  // No Gmail tab open - create one in background
  const tab = await chrome.tabs.create({
    url: 'https://mail.google.com/mail/u/0/',
    active: false
  });

  // Wait for tab to load
  await new Promise(resolve => {
    const listener = (tabId, info) => {
      if (tabId === tab.id && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });

  // Give content script time to initialize
  await new Promise(r => setTimeout(r, 2000));

  return tab;
}

// Send message to content script in Gmail tab
async function sendToContentScript(tabId, message) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, message);
    return response;
  } catch (error) {
    console.error('Error sending to content script:', error);
    throw new Error('Cannot communicate with Gmail. Please make sure Gmail is open and refresh the page.');
  }
}

// Check if Gmail tab is ready
async function checkGmailReady() {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://mail.google.com/*' });
    console.log('Inbox Cleaner BG: Found Gmail tabs:', tabs.length);

    if (tabs.length === 0) {
      return { ready: false, error: 'No Gmail tab found' };
    }

    const tab = tabs[0];
    console.log('Inbox Cleaner BG: Gmail tab id:', tab.id);

    // Try to ping content script
    try {
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'ping' });
      console.log('Inbox Cleaner BG: Ping response:', response);
      if (response?.ready) {
        return { ready: true, tabId: tab.id };
      }
    } catch (e) {
      console.log('Inbox Cleaner BG: Content script not responding, injecting...');
    }

    // Content script not ready, try to inject it
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      console.log('Inbox Cleaner BG: Content script injected');

      // Wait a bit and try again
      await new Promise(r => setTimeout(r, 500));

      const response = await chrome.tabs.sendMessage(tab.id, { action: 'ping' });
      if (response?.ready) {
        return { ready: true, tabId: tab.id };
      }
    } catch (e) {
      console.log('Inbox Cleaner BG: Failed to inject:', e.message);
    }

    return { ready: false, error: 'Content script not responding' };
  } catch (error) {
    console.error('Inbox Cleaner BG: checkGmailReady error:', error);
    return { ready: false, error: error.message };
  }
}

// Run cleanup via content script
async function runCleanupViaContentScript(sendProgress = null) {
  const { settings } = await chrome.storage.sync.get('settings');
  console.log('Inbox Cleaner BG: Settings:', JSON.stringify(settings));

  if (!settings) {
    throw new Error('No settings found');
  }

  const gmailStatus = await checkGmailReady();
  console.log('Inbox Cleaner BG: Gmail status:', gmailStatus);

  if (!gmailStatus.ready) {
    throw new Error('Gmail tab not ready. Please open Gmail and try again.');
  }

  const tabId = gmailStatus.tabId;
  const results = {
    timestamp: new Date().toISOString(),
    categories: {},
    totalDeleted: 0,
    errors: []
  };

  console.log('Inbox Cleaner BG: All categories:', settings.categories);

  const categories = Object.entries(settings.categories)
    .filter(([_, config]) => config.enabled)
    .map(([name, config]) => ({ name, daysOld: config.daysOld }));

  console.log('Inbox Cleaner BG: Enabled categories to process:', categories);

  if (categories.length === 0) {
    console.log('Inbox Cleaner BG: No categories enabled!');
    return results;
  }

  for (const category of categories) {
    console.log(`Inbox Cleaner BG: Processing ${category.name}, older than ${category.daysOld} days`);
    try {
      if (sendProgress) {
        sendProgress({
          type: 'category_start',
          category: category.name
        });
      }

      const result = await sendToContentScript(tabId, {
        action: 'deleteOldEmails',
        category: category.name,
        daysOld: category.daysOld
      });

      results.categories[category.name] = result;
      results.totalDeleted += result.deleted || 0;

    } catch (error) {
      console.error(`Error processing ${category.name}:`, error);
      results.errors.push({
        category: category.name,
        error: error.message
      });
    }
  }

  // Save last run info
  await chrome.storage.local.set({
    lastRun: results
  });

  return results;
}

// Get category counts via content script
async function getCategoryCountsViaContentScript() {
  const gmailStatus = await checkGmailReady();
  if (!gmailStatus.ready) {
    throw new Error('Gmail tab not ready');
  }

  const categories = ['Promotions', 'Social', 'Forums', 'Updates'];
  const result = await sendToContentScript(gmailStatus.tabId, {
    action: 'getEmailCounts',
    categories: categories
  });

  return result.counts;
}

// Message handlers for popup communication
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender, sendResponse);
  return true; // Keep channel open for async response
});

async function handleMessage(message, sender, sendResponse) {
  try {
    switch (message.action) {
      case 'getSettings':
        const { settings } = await chrome.storage.sync.get('settings');
        sendResponse({ success: true, settings: settings || DEFAULT_SETTINGS });
        break;

      case 'saveSettings':
        await chrome.storage.sync.set({ settings: message.settings });
        await setupAlarm();
        sendResponse({ success: true });
        break;

      case 'runNow':
        const results = await runCleanupViaContentScript((progress) => {
          chrome.runtime.sendMessage({
            type: 'cleanupProgress',
            ...progress
          }).catch(() => {});
        });
        sendResponse({ success: true, results });
        break;

      case 'getLastRun':
        const { lastRun } = await chrome.storage.local.get('lastRun');
        sendResponse({ success: true, lastRun });
        break;

      case 'checkGmailReady':
        const status = await checkGmailReady();
        sendResponse({ success: true, ...status });
        break;

      case 'getCategoryCounts':
        const counts = await getCategoryCountsViaContentScript();
        sendResponse({ success: true, counts });
        break;

      case 'openGmail':
        await chrome.tabs.create({ url: 'https://mail.google.com/mail/u/0/' });
        sendResponse({ success: true });
        break;

      case 'resetSettings':
        await chrome.storage.sync.set({ settings: DEFAULT_SETTINGS });
        sendResponse({ success: true, settings: DEFAULT_SETTINGS });
        break;

      default:
        sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    console.error('Message handler error:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// Listen for content script ready notification
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === 'contentScriptReady') {
    console.log('Content script ready in tab:', sender.tab?.id);
  }
});
