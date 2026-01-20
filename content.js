// Content script for Gmail - runs on mail.google.com
// Uses Gmail's UI via the existing session

(function() {
  'use strict';

  if (!window.location.hostname.includes('mail.google.com')) {
    return;
  }

  console.log('Inbox Cleaner: Content script loaded');

  // Listen for messages from popup/background
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('Inbox Cleaner: Received message:', message);

    handleMessage(message)
      .then(response => {
        console.log('Inbox Cleaner: Success response:', response);
        sendResponse(response);
      })
      .catch(err => {
        console.error('Inbox Cleaner: Error:', err);
        sendResponse({ success: false, error: err.message || 'Unknown error' });
      });

    return true; // Keep channel open for async response
  });

  async function handleMessage(message) {
    if (!message || !message.action) {
      throw new Error('Invalid message: no action specified');
    }

    switch (message.action) {
      case 'ping':
        return { success: true, ready: true };

      case 'getEmailCounts':
        if (!message.categories || !Array.isArray(message.categories)) {
          throw new Error('Invalid categories parameter');
        }
        return await getEmailCounts(message.categories);

      case 'deleteOldEmails':
        if (!message.category) {
          throw new Error('Invalid category parameter');
        }
        const daysOld = parseInt(message.daysOld, 10);
        if (isNaN(daysOld) || daysOld < 1) {
          throw new Error(`Invalid daysOld parameter: ${message.daysOld}`);
        }
        return await deleteOldEmails(message.category, daysOld);

      default:
        throw new Error('Unknown action: ' + message.action);
    }
  }

  // Category name mapping
  const CATEGORY_MAP = {
    'Promotions': 'promotions',
    'Social': 'social',
    'Updates': 'updates',
    'Forums': 'forums'
  };

  // Wait for Gmail to finish loading with timeout
  function waitForGmailLoad(timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();

      const check = () => {
        const elapsed = Date.now() - startTime;

        if (elapsed > timeoutMs) {
          console.log('Inbox Cleaner: Timeout waiting for Gmail to load');
          resolve(); // Resolve anyway, let caller handle empty results
          return;
        }

        // Check for email rows or "no results" indicator
        const emails = document.querySelectorAll('tr.zA');
        const noResults = document.querySelector('.TD');

        if (emails.length > 0 || noResults) {
          setTimeout(resolve, 300); // Small extra delay
        } else {
          setTimeout(check, 200);
        }
      };

      setTimeout(check, 500);
    });
  }

  // Get email counts for categories
  async function getEmailCounts(categories) {
    const counts = {};

    for (const category of categories) {
      try {
        const catName = CATEGORY_MAP[category] || category.toLowerCase();
        const query = `category:${catName}`;

        console.log(`Inbox Cleaner: Counting ${category} with query: ${query}`);

        window.location.hash = `#search/${encodeURIComponent(query)}`;
        await waitForGmailLoad();

        const rows = document.querySelectorAll('tr.zA');
        counts[category] = rows.length;

        console.log(`Inbox Cleaner: ${category} count: ${rows.length}`);
        await sleep(500);

      } catch (error) {
        console.error(`Inbox Cleaner: Error counting ${category}:`, error);
        counts[category] = 'error';
      }
    }

    // Return to inbox
    window.location.hash = '#inbox';
    return { success: true, counts };
  }

  // Delete old emails from a category
  async function deleteOldEmails(category, daysOld) {
    console.log(`Inbox Cleaner: Starting deletion for ${category}, older than ${daysOld} days`);

    // Validate parameters
    if (!category || typeof category !== 'string') {
      throw new Error('Invalid category');
    }
    if (!Number.isInteger(daysOld) || daysOld < 1 || daysOld > 3650) {
      throw new Error(`Invalid daysOld: ${daysOld}`);
    }

    const catName = CATEGORY_MAP[category] || category.toLowerCase();
    const query = `category:${catName} older_than:${daysOld}d`;

    console.log(`Inbox Cleaner: Query: "${query}"`);

    // Navigate to search
    try {
      window.location.hash = `#search/${encodeURIComponent(query)}`;
      await waitForGmailLoad();
      await sleep(1000);
    } catch (error) {
      throw new Error(`Failed to navigate to search: ${error.message}`);
    }

    // Count emails found
    let rows = document.querySelectorAll('tr.zA');
    const initialCount = rows.length;

    console.log(`Inbox Cleaner: Found ${initialCount} emails for query "${query}"`);

    if (initialCount === 0) {
      console.log('Inbox Cleaner: No emails match criteria');
      window.location.hash = '#inbox';
      return {
        success: true,
        category: category,
        daysOld: daysOld,
        deleted: 0,
        message: 'No emails found matching criteria'
      };
    }

    let totalDeleted = 0;
    let attempts = 0;
    const maxAttempts = 10;
    let lastError = null;
    let previousCount = initialCount;

    while (attempts < maxAttempts) {
      attempts++;

      try {
        rows = document.querySelectorAll('tr.zA');
        const currentCount = rows.length;

        console.log(`Inbox Cleaner: Attempt ${attempts}/${maxAttempts}, ${currentCount} emails visible`);

        if (currentCount === 0) {
          console.log('Inbox Cleaner: No more emails to delete');
          break;
        }

        // Try to select all emails (may select all matching, not just visible)
        const selectResult = await selectAllEmails(rows);
        if (selectResult === 0 || selectResult === false) {
          console.log('Inbox Cleaner: Could not select emails');
          lastError = 'Could not select emails';
          break;
        }

        const selectedAll = selectResult === 'all';
        console.log(`Inbox Cleaner: Selection result: ${selectResult}, selectedAll: ${selectedAll}`);

        // Wait for toolbar to update after selection
        await sleep(800);

        // Find and click delete button
        const deleteClicked = await clickDeleteButton();
        if (!deleteClicked) {
          console.log('Inbox Cleaner: Could not click delete button');
          lastError = 'Delete button not found or not clickable';
          break;
        }

        // Wait for deletion to process
        await sleep(2500);

        // Wait for any confirmation dialog and handle it
        await handleConfirmationDialog();

        // Wait more for Gmail to process
        await sleep(1500);

        // Refresh search to check remaining
        window.location.hash = `#search/${encodeURIComponent(query)}`;
        await waitForGmailLoad();
        await sleep(1000);

        // Check how many emails remain
        const newRows = document.querySelectorAll('tr.zA');
        const newCount = newRows.length;

        console.log(`Inbox Cleaner: After deletion, ${newCount} emails remain (was ${previousCount})`);

        // Calculate actual deleted count
        if (selectedAll) {
          // If we selected all, and now there are 0, we deleted all
          totalDeleted = initialCount;
          if (newCount === 0) {
            console.log('Inbox Cleaner: All emails deleted');
            break;
          }
        } else {
          // We only deleted visible emails
          const deletedThisRound = previousCount - newCount;
          if (deletedThisRound > 0) {
            totalDeleted += deletedThisRound;
            console.log(`Inbox Cleaner: Deleted ${deletedThisRound} this round, total: ${totalDeleted}`);
          } else if (newCount >= previousCount) {
            // Deletion didn't reduce count - something is wrong
            console.log('Inbox Cleaner: Deletion may not have worked');
            lastError = 'Deletion did not reduce email count';
            break;
          }
        }

        previousCount = newCount;

        if (newCount === 0) {
          break;
        }

      } catch (error) {
        console.error(`Inbox Cleaner: Error in attempt ${attempts}:`, error);
        lastError = error.message;
        break;
      }
    }

    // Return to inbox
    window.location.hash = '#inbox';

    const result = {
      success: true,
      category: category,
      daysOld: daysOld,
      deleted: totalDeleted,
      attempts: attempts
    };

    if (lastError) {
      result.warning = lastError;
    }

    console.log('Inbox Cleaner: Deletion complete:', result);
    return result;
  }

  // Select all emails matching search (not just visible ones)
  async function selectAllEmails(rows) {
    // Step 1: Click the select-all checkbox in toolbar
    const selectAllSelectors = [
      '.T-Jo-auh',
      'div[gh="mtb"] span[role="checkbox"]',
      'div[gh="mtb"] div[role="checkbox"]',
      'div[role="checkbox"][aria-label*="Select"]',
      'div[role="checkbox"][aria-label*="Seç"]',
      'div[role="checkbox"][aria-label*="Tümünü"]',
      'span[role="checkbox"][aria-label*="Select"]'
    ];

    let checkboxClicked = false;
    for (const selector of selectAllSelectors) {
      const selectAll = document.querySelector(selector);
      if (selectAll) {
        console.log(`Inbox Cleaner: Found select-all with selector: ${selector}`);
        selectAll.click();
        await sleep(500);

        // Verify emails are selected
        const selectedEmails = document.querySelectorAll('tr.zA.x7, tr.zA[aria-selected="true"]');
        console.log(`Inbox Cleaner: After click, ${selectedEmails.length} emails appear selected`);

        checkboxClicked = true;
        break;
      }
    }

    if (!checkboxClicked) {
      // Fallback: select individual checkboxes
      console.log('Inbox Cleaner: Select-all not found, selecting individually');
      let selected = 0;

      for (const row of rows) {
        const checkbox = row.querySelector('div[role="checkbox"], span[role="checkbox"]');
        if (checkbox && checkbox.getAttribute('aria-checked') !== 'true') {
          checkbox.click();
          selected++;
          await sleep(30);
        }
      }

      console.log(`Inbox Cleaner: Selected ${selected} emails individually`);
      return selected > 0 ? selected : 0;
    }

    // Step 2: Look for "Select all conversations that match this search" link
    // This appears when there are more emails than visible on one page
    // It appears in a yellow/beige banner above the email list
    await sleep(500);

    // Look specifically in the notification/banner area
    const bannerSelectors = [
      '.ya',           // Gmail's notification banner class
      '.Tm',           // Another banner class
      '[role="alert"]' // Accessibility alert role
    ];

    for (const bannerSelector of bannerSelectors) {
      const banners = document.querySelectorAll(bannerSelector);
      for (const banner of banners) {
        const links = banner.querySelectorAll('span[role="link"], a, span.bog');
        for (const link of links) {
          const text = (link.textContent || '').toLowerCase();
          // Match "Select all X conversations" in various languages
          // Must contain number or "all" to avoid false matches
          if ((text.includes('select all') || text.includes('tüm')) &&
              (text.match(/\d+/) || text.includes('conversation') || text.includes('ileti') || text.includes('görüşme'))) {
            console.log(`Inbox Cleaner: Clicking "Select all conversations": "${link.textContent}"`);
            link.click();
            await sleep(500);
            return 'all'; // Indicate all conversations selected
          }
        }
      }
    }

    console.log('Inbox Cleaner: Selected visible emails only (no "select all" banner found)');
    return rows.length;
  }

  // Click the delete/trash button
  async function clickDeleteButton() {
    // Wait a moment for delete button to become active after selection
    await sleep(300);

    // Delete button search terms in multiple languages
    const deleteTerms = [
      'delete', 'sil', 'trash', 'çöp', 'çöp kutusu',
      'move to trash', 'çöpe taşı', 'löschen', 'supprimer', 'taşı'
    ];

    // Helper function to simulate real click
    const simulateClick = (element) => {
      // Try multiple click methods
      element.focus();

      // Method 1: Native click
      element.click();

      // Method 2: Dispatch mouse events
      const mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window });
      const mouseUp = new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window });
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, view: window });

      element.dispatchEvent(mouseDown);
      element.dispatchEvent(mouseUp);
      element.dispatchEvent(click);
    };

    // Method 1: Find delete button by class 'nX' (Gmail's delete button class) or act="10"
    const deleteByClass = document.querySelector('div.nX[role="button"], div[act="10"][role="button"]');
    if (deleteByClass) {
      console.log('Inbox Cleaner: Found delete button by class nX or act=10');
      simulateClick(deleteByClass);
      await sleep(500);
      return true;
    }

    // Method 2: Try toolbar buttons with aria-label
    const toolbar = document.querySelector('div[gh="mtb"]');
    if (toolbar) {
      // Log all toolbar buttons for debugging
      const allToolbarButtons = toolbar.querySelectorAll('[role="button"]');
      console.log(`Inbox Cleaner: Found ${allToolbarButtons.length} toolbar buttons`);
      allToolbarButtons.forEach((btn, i) => {
        const label = btn.getAttribute('aria-label') || 'no-label';
        const tooltip = btn.getAttribute('data-tooltip') || '';
        console.log(`Inbox Cleaner: Toolbar button ${i}: aria-label="${label}", tooltip="${tooltip}"`);
      });

      // Get ALL clickable elements in toolbar
      const buttons = toolbar.querySelectorAll('[role="button"]');

      for (const btn of buttons) {
        const label = (btn.getAttribute('aria-label') || '').toLowerCase();
        const tooltip = (btn.getAttribute('data-tooltip') || '').toLowerCase();
        const title = (btn.getAttribute('title') || '').toLowerCase();
        const text = label + ' ' + tooltip + ' ' + title;

        for (const term of deleteTerms) {
          if (text.includes(term)) {
            console.log(`Inbox Cleaner: Clicking delete button (matched: ${term})`);
            simulateClick(btn);
            await sleep(500);
            return true;
          }
        }
      }

      // Method 3: Look for delete button by icon class ar9 (trash icon)
      const trashIcon = toolbar.querySelector('.ar9');
      if (trashIcon) {
        const deleteBtn = trashIcon.closest('[role="button"]');
        if (deleteBtn) {
          console.log('Inbox Cleaner: Found delete button by trash icon class ar9');
          simulateClick(deleteBtn);
          await sleep(500);
          return true;
        }
      }
    } else {
      console.log('Inbox Cleaner: Toolbar div[gh="mtb"] not found!');
    }

    // Method 4: Try global search for delete button
    const allButtons = document.querySelectorAll('[role="button"][aria-label], button[aria-label]');
    for (const btn of allButtons) {
      const label = (btn.getAttribute('aria-label') || '').toLowerCase();
      for (const term of deleteTerms) {
        if (label.includes(term)) {
          console.log(`Inbox Cleaner: Found delete button globally (matched: ${term})`);
          simulateClick(btn);
          await sleep(500);
          return true;
        }
      }
    }

    // Method 4: Use keyboard shortcut '#' to delete (Gmail shortcut)
    console.log('Inbox Cleaner: Trying keyboard shortcut # for delete');
    try {
      // Dispatch keyboard event for '#' key
      const event = new KeyboardEvent('keydown', {
        key: '#',
        code: 'Digit3',
        keyCode: 51,
        which: 51,
        shiftKey: true,
        bubbles: true,
        cancelable: true
      });
      document.body.dispatchEvent(event);
      await sleep(500);

      // Check if emails are still selected - if not, deletion might have worked
      const selectedAfter = document.querySelectorAll('tr.zA.x7[aria-checked="true"], tr.zA div[role="checkbox"][aria-checked="true"]');
      if (selectedAfter.length === 0) {
        console.log('Inbox Cleaner: Keyboard shortcut may have worked');
        return true;
      }
    } catch (e) {
      console.log('Inbox Cleaner: Keyboard shortcut failed:', e);
    }

    console.log('Inbox Cleaner: Delete button not found');
    return false;
  }

  // Handle Gmail confirmation dialogs (e.g., "Delete X conversations?")
  async function handleConfirmationDialog() {
    // Look for confirmation dialog buttons
    const confirmSelectors = [
      'button[name="ok"]',
      'button[data-action="ok"]',
      'div[role="dialog"] button[name="ok"]',
      'div[role="alertdialog"] button',
      'div.Kj-JD-K7 button',  // Gmail dialog button container
    ];

    for (const selector of confirmSelectors) {
      const buttons = document.querySelectorAll(selector);
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase();
        // Match OK, Delete, Confirm buttons in various languages
        if (text.includes('ok') || text.includes('delete') || text.includes('sil') ||
            text.includes('confirm') || text.includes('onayla') || text.includes('tamam')) {
          console.log(`Inbox Cleaner: Clicking confirmation button: ${btn.textContent}`);
          btn.click();
          await sleep(500);
          return true;
        }
      }
    }

    return false;
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Notify background that content script is ready
  chrome.runtime.sendMessage({ type: 'contentScriptReady' }).catch(() => {});

})();
