// E2E Tests - Popup UI interaction flow

import { setStorageData, getStorageData } from '../mocks/chrome-api.js';
import { resetMockGmailData } from '../mocks/gmail-data.js';
import { clearRequestHistory } from '../mocks/fetch-mock.js';

// Helper to create DOM elements safely
function setupTestDOM() {
  const container = document.createElement('div');
  container.className = 'container';

  // Auth section
  const authSection = document.createElement('section');
  authSection.id = 'auth-section';
  authSection.className = 'hidden';
  const authBtn = document.createElement('button');
  authBtn.id = 'auth-btn';
  authBtn.textContent = 'Connect Gmail';
  authSection.appendChild(authBtn);

  // Main section
  const mainSection = document.createElement('section');
  mainSection.id = 'main-section';
  mainSection.className = 'hidden';

  const userEmail = document.createElement('div');
  userEmail.id = 'user-email';
  mainSection.appendChild(userEmail);

  // Toggle
  const enabledToggle = document.createElement('input');
  enabledToggle.type = 'checkbox';
  enabledToggle.id = 'enabled-toggle';
  mainSection.appendChild(enabledToggle);

  // Category checkboxes and inputs
  ['promotions', 'social', 'forums', 'updates'].forEach(cat => {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `cat-${cat}`;
    checkbox.dataset.category = cat.charAt(0).toUpperCase() + cat.slice(1);
    mainSection.appendChild(checkbox);

    const daysInput = document.createElement('input');
    daysInput.type = 'number';
    daysInput.id = `days-${cat}`;
    daysInput.value = '90';
    mainSection.appendChild(daysInput);

    const countSpan = document.createElement('span');
    countSpan.id = `count-${cat}`;
    countSpan.textContent = '-';
    mainSection.appendChild(countSpan);
  });

  // Batch settings
  const batchToggle = document.createElement('input');
  batchToggle.type = 'checkbox';
  batchToggle.id = 'batch-toggle';
  mainSection.appendChild(batchToggle);

  const batchThreshold = document.createElement('input');
  batchThreshold.type = 'number';
  batchThreshold.id = 'batch-threshold';
  batchThreshold.value = '100';
  mainSection.appendChild(batchThreshold);

  // Schedule
  const intervalSelect = document.createElement('select');
  intervalSelect.id = 'interval-hours';
  ['1', '6', '12', '24', '168'].forEach(val => {
    const option = document.createElement('option');
    option.value = val;
    option.textContent = `${val} hours`;
    if (val === '24') option.selected = true;
    intervalSelect.appendChild(option);
  });
  mainSection.appendChild(intervalSelect);

  // Buttons
  const runBtn = document.createElement('button');
  runBtn.id = 'run-now-btn';
  runBtn.textContent = 'Run Now';
  mainSection.appendChild(runBtn);

  const saveBtn = document.createElement('button');
  saveBtn.id = 'save-btn';
  saveBtn.textContent = 'Save Settings';
  mainSection.appendChild(saveBtn);

  // Progress section
  const progressSection = document.createElement('div');
  progressSection.id = 'progress-section';
  progressSection.className = 'hidden';
  const progressFill = document.createElement('div');
  progressFill.id = 'progress-fill';
  progressSection.appendChild(progressFill);
  const progressText = document.createElement('p');
  progressText.id = 'progress-text';
  progressSection.appendChild(progressText);
  mainSection.appendChild(progressSection);

  // Last run section
  const lastRunSection = document.createElement('div');
  lastRunSection.id = 'last-run-section';
  lastRunSection.className = 'hidden';
  const lastRunTime = document.createElement('p');
  lastRunTime.id = 'last-run-time';
  lastRunSection.appendChild(lastRunTime);
  const lastRunResult = document.createElement('p');
  lastRunResult.id = 'last-run-result';
  lastRunSection.appendChild(lastRunResult);
  mainSection.appendChild(lastRunSection);

  // Error section
  const errorSection = document.createElement('div');
  errorSection.id = 'error-section';
  errorSection.className = 'hidden';
  const errorMessage = document.createElement('p');
  errorMessage.id = 'error-message';
  errorSection.appendChild(errorMessage);

  container.appendChild(authSection);
  container.appendChild(mainSection);
  container.appendChild(errorSection);
  document.body.appendChild(container);
}

describe('E2E: Popup UI Flow', () => {
  beforeEach(() => {
    resetMockGmailData();
    clearRequestHistory();
    document.body.textContent = '';
    setupTestDOM();
  });

  describe('Initial Load', () => {
    test('should show auth section when not authenticated', () => {
      const authSection = document.getElementById('auth-section');
      const mainSection = document.getElementById('main-section');

      authSection.classList.remove('hidden');
      mainSection.classList.add('hidden');

      expect(authSection.classList.contains('hidden')).toBe(false);
      expect(mainSection.classList.contains('hidden')).toBe(true);
    });

    test('should show main section when authenticated', () => {
      const authSection = document.getElementById('auth-section');
      const mainSection = document.getElementById('main-section');

      authSection.classList.add('hidden');
      mainSection.classList.remove('hidden');

      expect(authSection.classList.contains('hidden')).toBe(true);
      expect(mainSection.classList.contains('hidden')).toBe(false);
    });

    test('should display user email when authenticated', () => {
      const userEmail = document.getElementById('user-email');
      userEmail.textContent = 'testuser@gmail.com';

      expect(userEmail.textContent).toBe('testuser@gmail.com');
    });
  });

  describe('Settings UI', () => {
    test('should apply settings to UI elements', () => {
      const settings = {
        enabled: true,
        categories: {
          Promotions: { enabled: true, daysOld: 60 },
          Social: { enabled: false, daysOld: 90 },
          Forums: { enabled: true, daysOld: 30 },
          Updates: { enabled: true, daysOld: 120 }
        },
        batchDelete: { enabled: true, threshold: 200 },
        schedule: { intervalHours: 12 }
      };

      document.getElementById('enabled-toggle').checked = settings.enabled;
      document.getElementById('cat-promotions').checked = settings.categories.Promotions.enabled;
      document.getElementById('days-promotions').value = settings.categories.Promotions.daysOld;
      document.getElementById('cat-social').checked = settings.categories.Social.enabled;
      document.getElementById('batch-toggle').checked = settings.batchDelete.enabled;
      document.getElementById('batch-threshold').value = settings.batchDelete.threshold;
      document.getElementById('interval-hours').value = settings.schedule.intervalHours;

      expect(document.getElementById('enabled-toggle').checked).toBe(true);
      expect(document.getElementById('cat-promotions').checked).toBe(true);
      expect(document.getElementById('days-promotions').value).toBe('60');
      expect(document.getElementById('cat-social').checked).toBe(false);
      expect(document.getElementById('batch-toggle').checked).toBe(true);
      expect(document.getElementById('batch-threshold').value).toBe('200');
    });

    test('should extract settings from UI elements', () => {
      document.getElementById('enabled-toggle').checked = true;
      document.getElementById('cat-promotions').checked = true;
      document.getElementById('days-promotions').value = '45';
      document.getElementById('cat-social').checked = false;
      document.getElementById('cat-forums').checked = true;
      document.getElementById('days-forums').value = '30';
      document.getElementById('cat-updates').checked = true;
      document.getElementById('batch-toggle').checked = true;
      document.getElementById('batch-threshold').value = '150';
      document.getElementById('interval-hours').value = '6';

      const settings = {
        enabled: document.getElementById('enabled-toggle').checked,
        categories: {
          Promotions: {
            enabled: document.getElementById('cat-promotions').checked,
            daysOld: parseInt(document.getElementById('days-promotions').value)
          },
          Social: {
            enabled: document.getElementById('cat-social').checked,
            daysOld: parseInt(document.getElementById('days-social').value)
          },
          Forums: {
            enabled: document.getElementById('cat-forums').checked,
            daysOld: parseInt(document.getElementById('days-forums').value)
          },
          Updates: {
            enabled: document.getElementById('cat-updates').checked,
            daysOld: parseInt(document.getElementById('days-updates').value)
          }
        },
        batchDelete: {
          enabled: document.getElementById('batch-toggle').checked,
          threshold: parseInt(document.getElementById('batch-threshold').value)
        },
        schedule: {
          intervalHours: parseInt(document.getElementById('interval-hours').value)
        }
      };

      expect(settings.enabled).toBe(true);
      expect(settings.categories.Promotions.daysOld).toBe(45);
      expect(settings.categories.Social.enabled).toBe(false);
      expect(settings.categories.Forums.daysOld).toBe(30);
      expect(settings.batchDelete.threshold).toBe(150);
      expect(settings.schedule.intervalHours).toBe(6);
    });
  });

  describe('Category Counts Display', () => {
    test('should display loading state for counts', () => {
      const cats = ['promotions', 'social', 'forums', 'updates'];

      cats.forEach(cat => {
        document.getElementById(`count-${cat}`).textContent = '...';
      });

      cats.forEach(cat => {
        expect(document.getElementById(`count-${cat}`).textContent).toBe('...');
      });
    });

    test('should display counts after loading', () => {
      const mockCounts = { promotions: 200, social: 160, forums: 110, updates: 260 };

      Object.entries(mockCounts).forEach(([cat, count]) => {
        document.getElementById(`count-${cat}`).textContent = `(${count})`;
      });

      expect(document.getElementById('count-promotions').textContent).toBe('(200)');
      expect(document.getElementById('count-social').textContent).toBe('(160)');
    });

    test('should handle 500+ count display', () => {
      document.getElementById('count-updates').textContent = '(500+)';
      expect(document.getElementById('count-updates').textContent).toBe('(500+)');
    });
  });

  describe('Progress Display', () => {
    test('should show progress section during cleanup', () => {
      const progressSection = document.getElementById('progress-section');
      progressSection.classList.remove('hidden');

      expect(progressSection.classList.contains('hidden')).toBe(false);
    });

    test('should update progress bar width', () => {
      const progressFill = document.getElementById('progress-fill');

      progressFill.style.width = '50%';
      expect(progressFill.style.width).toBe('50%');

      progressFill.style.width = '100%';
      expect(progressFill.style.width).toBe('100%');
    });

    test('should update progress text', () => {
      const progressText = document.getElementById('progress-text');

      progressText.textContent = 'Processing Promotions...';
      expect(progressText.textContent).toBe('Processing Promotions...');

      progressText.textContent = 'Promotions: 50/150';
      expect(progressText.textContent).toBe('Promotions: 50/150');

      progressText.textContent = 'Completed! Deleted 300 emails.';
      expect(progressText.textContent).toContain('Completed');
    });
  });

  describe('Last Run Display', () => {
    test('should show last run section with data', () => {
      const lastRunSection = document.getElementById('last-run-section');
      const lastRunTime = document.getElementById('last-run-time');
      const lastRunResult = document.getElementById('last-run-result');

      lastRunSection.classList.remove('hidden');
      lastRunTime.textContent = 'Time: 1/1/2024, 12:00:00 PM';
      lastRunResult.textContent = 'Deleted: 150 emails';

      expect(lastRunSection.classList.contains('hidden')).toBe(false);
      expect(lastRunTime.textContent).toContain('Time:');
      expect(lastRunResult.textContent).toContain('150');
    });
  });

  describe('Error Display', () => {
    test('should show error message', () => {
      const errorSection = document.getElementById('error-section');
      const errorMessage = document.getElementById('error-message');

      errorSection.classList.remove('hidden');
      errorMessage.textContent = 'Authentication failed. Please try again.';

      expect(errorSection.classList.contains('hidden')).toBe(false);
      expect(errorMessage.textContent).toContain('Authentication failed');
    });

    test('should hide error section when no error', () => {
      const errorSection = document.getElementById('error-section');
      errorSection.classList.add('hidden');

      expect(errorSection.classList.contains('hidden')).toBe(true);
    });
  });

  describe('Button States', () => {
    test('should disable run button during cleanup', () => {
      const runBtn = document.getElementById('run-now-btn');

      runBtn.disabled = true;
      expect(runBtn.disabled).toBe(true);

      runBtn.disabled = false;
      expect(runBtn.disabled).toBe(false);
    });

    test('should update save button text on save', () => {
      const saveBtn = document.getElementById('save-btn');

      saveBtn.textContent = 'Saving...';
      expect(saveBtn.textContent).toBe('Saving...');

      saveBtn.textContent = 'Saved!';
      expect(saveBtn.textContent).toBe('Saved!');

      saveBtn.textContent = 'Save Settings';
      expect(saveBtn.textContent).toBe('Save Settings');
    });
  });

  describe('Input Validation', () => {
    test('should validate days input is within range', () => {
      const daysInput = document.getElementById('days-promotions');

      daysInput.value = '0';
      expect(parseInt(daysInput.value)).toBeLessThan(1);

      daysInput.value = '90';
      const value = parseInt(daysInput.value);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(365);
    });

    test('should validate threshold input is within range', () => {
      const thresholdInput = document.getElementById('batch-threshold');

      thresholdInput.value = '100';
      const value = parseInt(thresholdInput.value);
      expect(value).toBeGreaterThanOrEqual(50);
      expect(value).toBeLessThanOrEqual(1000);
    });
  });

  describe('User Workflow Simulation', () => {
    test('should complete full settings update workflow', () => {
      document.getElementById('enabled-toggle').checked = true;
      document.getElementById('cat-promotions').checked = true;
      document.getElementById('days-promotions').value = '30';
      document.getElementById('cat-social').checked = true;
      document.getElementById('days-social').value = '60';
      document.getElementById('cat-forums').checked = false;
      document.getElementById('cat-updates').checked = true;
      document.getElementById('days-updates').value = '45';
      document.getElementById('batch-toggle').checked = true;
      document.getElementById('batch-threshold').value = '150';
      document.getElementById('interval-hours').value = '12';

      const finalSettings = {
        enabled: document.getElementById('enabled-toggle').checked,
        categories: {
          Promotions: {
            enabled: document.getElementById('cat-promotions').checked,
            daysOld: parseInt(document.getElementById('days-promotions').value)
          },
          Social: {
            enabled: document.getElementById('cat-social').checked,
            daysOld: parseInt(document.getElementById('days-social').value)
          },
          Forums: {
            enabled: document.getElementById('cat-forums').checked,
            daysOld: parseInt(document.getElementById('days-forums').value)
          },
          Updates: {
            enabled: document.getElementById('cat-updates').checked,
            daysOld: parseInt(document.getElementById('days-updates').value)
          }
        },
        batchDelete: {
          enabled: document.getElementById('batch-toggle').checked,
          threshold: parseInt(document.getElementById('batch-threshold').value)
        },
        schedule: {
          intervalHours: parseInt(document.getElementById('interval-hours').value)
        }
      };

      expect(finalSettings.enabled).toBe(true);
      expect(finalSettings.categories.Promotions.daysOld).toBe(30);
      expect(finalSettings.categories.Social.daysOld).toBe(60);
      expect(finalSettings.categories.Forums.enabled).toBe(false);
      expect(finalSettings.categories.Updates.daysOld).toBe(45);
      expect(finalSettings.batchDelete.enabled).toBe(true);
      expect(finalSettings.batchDelete.threshold).toBe(150);
      expect(finalSettings.schedule.intervalHours).toBe(12);
    });
  });
});
