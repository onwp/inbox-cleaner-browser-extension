// Popup script for Inbox Cleaner
// Works with content script - no OAuth needed

document.addEventListener('DOMContentLoaded', init);

let settings = null;

async function init() {
  // Check if Gmail is open and content script is ready
  const gmailStatus = await sendMessage({ action: 'checkGmailReady' });

  if (gmailStatus.success && gmailStatus.ready) {
    showMainSection();
  } else {
    showGmailRequired();
  }

  // Set up event listeners
  setupEventListeners();

  // Listen for progress updates from background
  chrome.runtime.onMessage.addListener(handleBackgroundMessage);
}

function showGmailRequired() {
  document.getElementById('gmail-required-section').classList.remove('hidden');
  document.getElementById('main-section').classList.add('hidden');
}

async function showMainSection() {
  document.getElementById('gmail-required-section').classList.add('hidden');
  document.getElementById('main-section').classList.remove('hidden');

  // Load settings
  await loadSettings();

  // Load category counts
  loadCategoryCounts();

  // Load last run info
  loadLastRun();
}

async function loadSettings() {
  const result = await sendMessage({ action: 'getSettings' });

  if (result.success) {
    settings = result.settings;
    applySettingsToUI();
  }
}

function applySettingsToUI() {
  if (!settings) return;

  // Main toggle
  document.getElementById('enabled-toggle').checked = settings.enabled;

  // Categories
  const categories = ['Promotions', 'Social', 'Forums', 'Updates'];
  for (const cat of categories) {
    const catLower = cat.toLowerCase();
    const checkbox = document.getElementById(`cat-${catLower}`);
    const daysInput = document.getElementById(`days-${catLower}`);

    if (settings.categories[cat]) {
      checkbox.checked = settings.categories[cat].enabled;
      daysInput.value = settings.categories[cat].daysOld;
    }
  }

  // Batch delete
  document.getElementById('batch-toggle').checked = settings.batchDelete?.enabled || false;
  document.getElementById('batch-threshold').value = settings.batchDelete?.threshold || 100;

  // Schedule
  document.getElementById('interval-hours').value = settings.schedule?.intervalHours || 24;
}

function getSettingsFromUI() {
  const categories = ['Promotions', 'Social', 'Forums', 'Updates'];
  const categorySettings = {};

  for (const cat of categories) {
    const catLower = cat.toLowerCase();
    categorySettings[cat] = {
      enabled: document.getElementById(`cat-${catLower}`).checked,
      daysOld: parseInt(document.getElementById(`days-${catLower}`).value) || 90
    };
  }

  return {
    enabled: document.getElementById('enabled-toggle').checked,
    categories: categorySettings,
    batchDelete: {
      enabled: document.getElementById('batch-toggle').checked,
      threshold: parseInt(document.getElementById('batch-threshold').value) || 100
    },
    schedule: {
      intervalHours: parseInt(document.getElementById('interval-hours').value) || 24
    }
  };
}

async function loadCategoryCounts() {
  const categories = ['Promotions', 'Social', 'Forums', 'Updates'];

  // Show loading state
  for (const cat of categories) {
    document.getElementById(`count-${cat.toLowerCase()}`).textContent = '...';
  }

  try {
    const result = await sendMessage({ action: 'getCategoryCounts' });

    if (result.success) {
      for (const cat of categories) {
        const count = result.counts[cat];
        document.getElementById(`count-${cat.toLowerCase()}`).textContent =
          count === 'error' ? '-' : `(${count})`;
      }
    }
  } catch (error) {
    console.error('Failed to load category counts:', error);
    for (const cat of categories) {
      document.getElementById(`count-${cat.toLowerCase()}`).textContent = '-';
    }
  }
}

async function loadLastRun() {
  const result = await sendMessage({ action: 'getLastRun' });

  if (result.success && result.lastRun) {
    const lastRun = result.lastRun;
    const section = document.getElementById('last-run-section');
    section.classList.remove('hidden');

    const date = new Date(lastRun.timestamp);
    document.getElementById('last-run-time').textContent =
      `Time: ${date.toLocaleString()}`;
    document.getElementById('last-run-result').textContent =
      `Deleted: ${lastRun.totalDeleted} emails`;
  }
}

function setupEventListeners() {
  // Open Gmail button
  document.getElementById('open-gmail-btn').addEventListener('click', handleOpenGmail);

  // Refresh button
  document.getElementById('refresh-btn').addEventListener('click', handleRefresh);

  // Save button
  document.getElementById('save-btn').addEventListener('click', handleSave);

  // Run now button
  document.getElementById('run-now-btn').addEventListener('click', handleRunNow);

  // Reset to defaults button
  document.getElementById('reset-btn').addEventListener('click', handleReset);

  // Batch toggle - show/hide threshold row
  document.getElementById('batch-toggle').addEventListener('change', (e) => {
    const row = document.getElementById('batch-threshold-row');
    row.style.display = e.target.checked ? 'flex' : 'none';
  });
}

async function handleOpenGmail() {
  await sendMessage({ action: 'openGmail' });
  // Wait a bit then check status
  setTimeout(async () => {
    const status = await sendMessage({ action: 'checkGmailReady' });
    if (status.success && status.ready) {
      showMainSection();
    }
  }, 3000);
}

async function handleRefresh() {
  const btn = document.getElementById('refresh-btn');
  btn.disabled = true;
  btn.textContent = 'Checking...';

  const status = await sendMessage({ action: 'checkGmailReady' });

  if (status.success && status.ready) {
    showMainSection();
  } else {
    showError('Gmail not ready. Please open Gmail and refresh the page.');
  }

  btn.disabled = false;
  btn.textContent = 'Refresh';
}

async function handleSave() {
  const btn = document.getElementById('save-btn');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    settings = getSettingsFromUI();
    const result = await sendMessage({ action: 'saveSettings', settings });

    if (result.success) {
      btn.textContent = 'Saved!';
      setTimeout(() => {
        btn.textContent = 'Save Settings';
      }, 1500);
    } else {
      showError(result.error || 'Failed to save');
    }
  } catch (error) {
    showError(error.message);
  } finally {
    btn.disabled = false;
  }
}

async function handleReset() {
  const btn = document.getElementById('reset-btn');
  btn.disabled = true;
  btn.textContent = 'Resetting...';

  try {
    const result = await sendMessage({ action: 'resetSettings' });

    if (result.success) {
      settings = result.settings;
      applySettingsToUI();
      btn.textContent = 'Reset!';
      setTimeout(() => {
        btn.textContent = 'Reset to Defaults';
      }, 1500);
    } else {
      showError(result.error || 'Failed to reset');
    }
  } catch (error) {
    showError(error.message);
  } finally {
    btn.disabled = false;
  }
}

async function handleRunNow() {
  const btn = document.getElementById('run-now-btn');
  btn.disabled = true;

  const progressSection = document.getElementById('progress-section');
  progressSection.classList.remove('hidden');
  updateProgress(0, 'Saving settings...');

  try {
    // Save current UI settings first before running
    settings = getSettingsFromUI();
    await sendMessage({ action: 'saveSettings', settings });

    updateProgress(10, 'Starting cleanup...');
    const result = await sendMessage({ action: 'runNow' });

    if (result.success) {
      updateProgress(100, `Completed! Deleted ${result.results.totalDeleted} emails.`);

      // Refresh counts
      loadCategoryCounts();

      // Update last run
      loadLastRun();

      setTimeout(() => {
        progressSection.classList.add('hidden');
      }, 3000);
    } else {
      showError(result.error || 'Cleanup failed');
      progressSection.classList.add('hidden');
    }
  } catch (error) {
    showError(error.message);
    progressSection.classList.add('hidden');
  } finally {
    btn.disabled = false;
  }
}

function handleBackgroundMessage(message) {
  if (message.type === 'cleanupProgress') {
    if (message.category) {
      updateProgress(30, `Processing ${message.category}...`);
    }
  } else if (message.type === 'category_start') {
    updateProgress(20, `Processing ${message.category}...`);
  }
}

function updateProgress(percent, text) {
  document.getElementById('progress-fill').style.width = `${percent}%`;
  document.getElementById('progress-text').textContent = text;
}

function showError(message) {
  const section = document.getElementById('error-section');
  document.getElementById('error-message').textContent = message;
  section.classList.remove('hidden');

  setTimeout(() => {
    section.classList.add('hidden');
  }, 5000);
}

function sendMessage(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ success: false, error: chrome.runtime.lastError.message });
      } else {
        resolve(response);
      }
    });
  });
}
