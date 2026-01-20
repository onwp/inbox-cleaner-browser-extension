# Inbox Cleaner

A Chrome browser extension that automatically cleans up your Gmail inbox by deleting old emails from categories like Promotions, Social, Forums, and Updates.

## Features

- Automatically delete old emails based on configurable age thresholds
- Support for Gmail categories: Promotions, Social, Forums, Updates
- Configurable settings per category
- Background processing with scheduled cleanup
- Simple popup interface for configuration

## Installation (Unpacked Extension)

Since this extension is not published on the Chrome Web Store, you need to load it as an unpacked extension:

1. **Download or clone this repository** to your local machine

2. **Open Chrome Extensions page**
   - Open Chrome browser
   - Navigate to `chrome://extensions/`
   - Or go to Menu (three dots) > More tools > Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top-right corner

4. **Load the extension**
   - Click "Load unpacked" button
   - Navigate to and select the folder containing this extension (the folder with `manifest.json`)
   - Click "Select Folder"

5. **Pin the extension** (optional)
   - Click the puzzle piece icon in Chrome toolbar
   - Find "Inbox Cleaner" and click the pin icon

6. **Grant permissions**
   - The extension will request access to Gmail
   - Accept the permissions to allow the extension to function

## Usage

1. Click the Inbox Cleaner icon in your Chrome toolbar
2. Configure which categories to clean (Promotions, Social, Forums, Updates)
3. Set the age threshold for each category (e.g., delete emails older than 30 days)
4. Enable or disable automatic cleanup
5. The extension will run in the background and clean up emails based on your settings

## Disclaimer

**IMPORTANT: USE AT YOUR OWN RISK**

This extension permanently deletes emails from your Gmail account. By using this extension, you acknowledge and agree that:

- **You are solely responsible** for any emails that are deleted, lost, or otherwise affected by this extension
- **Deleted emails cannot be recovered** once they are permanently removed from your account
- The developers of this extension are **not liable** for any data loss, including but not limited to:
  - Accidentally deleted important emails
  - Emails deleted due to misconfiguration
  - Emails deleted due to bugs or unexpected behavior
  - Any other form of email loss or data corruption

- **Always maintain backups** of important emails before using this extension
- **Review your settings carefully** before enabling automatic cleanup
- **Test with non-critical email categories first** to ensure the extension behaves as expected

**THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND. IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES, OR OTHER LIABILITY ARISING FROM THE USE OF THIS SOFTWARE.**

## Development

### Prerequisites

- Node.js (for running tests)

### Install dependencies

```bash
npm install
```

### Run tests

```bash
npm test
```

### Run tests with coverage

```bash
npm run test:coverage
```

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
