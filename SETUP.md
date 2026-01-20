# Inbox Cleaner - Browser Extension

A Chrome extension that automatically cleans up your Gmail inbox by deleting old emails from categories like Promotions, Social, Forums, and Updates.

## Installation

1. Open `chrome://extensions/` in Chrome
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select this extension folder
5. Done!

## Usage

1. **Open Gmail** in a browser tab (mail.google.com)
2. Click the **Inbox Cleaner** extension icon
3. Configure which categories to clean and how old emails should be
4. Click **Run Now** to clean immediately, or enable **Auto-cleanup** for scheduled cleaning

## Features

| Feature | Description |
|---------|-------------|
| Category Cleanup | Delete old emails from Promotions, Social, Forums, Updates |
| Custom Days | Set different retention days per category (1-365 days) |
| Batch Delete | Mass delete when category exceeds threshold |
| Scheduled Cleanup | Auto-run every 1 hour to weekly |
| Progress Tracking | See real-time deletion progress |

## How It Works

- The extension injects into Gmail's web interface
- Uses your existing Gmail login session (no OAuth setup needed!)
- Searches and deletes emails using Gmail's basic HTML interface
- All processing happens in your browser - no data sent to external servers

## Requirements

- Google Chrome browser
- Gmail account (logged in)
- Gmail must be open in a tab for the extension to work

## Troubleshooting

### "Gmail Required" message
- Open Gmail (mail.google.com) in a browser tab
- Make sure you're logged in
- Click the "Refresh" button in the extension popup

### Extension not deleting emails
- Refresh the Gmail tab
- Check if you have emails matching the criteria (category + age)
- Look for errors in Chrome's extension console (chrome://extensions → Details → Service worker)

### Counts showing "-"
- Make sure Gmail is open and fully loaded
- Try refreshing the Gmail tab

## File Structure

```
inbox-cleaner-browser-extension/
├── manifest.json      # Extension configuration
├── background.js      # Service worker (schedules, messaging)
├── content.js         # Injected into Gmail (search, delete)
├── popup.html/css/js  # Extension popup UI
├── icons/             # Extension icons
└── SETUP.md           # This file
```

## Privacy

- No OAuth or API keys required
- No data sent to external servers
- All processing happens locally in your browser
- Uses your existing Gmail session
