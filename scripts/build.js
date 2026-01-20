#!/usr/bin/env node
/**
 * Build script for Inbox Cleaner extension
 *
 * Usage:
 *   node scripts/build.js --client-id YOUR_CLIENT_ID.apps.googleusercontent.com
 *
 * This script:
 * 1. Copies extension files to a 'dist' folder
 * 2. Updates manifest.json with your Client ID
 * 3. Creates a ready-to-load extension package
 */

const fs = require('fs');
const path = require('path');

// Parse arguments
const args = process.argv.slice(2);
let clientId = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--client-id' && args[i + 1]) {
    clientId = args[i + 1];
  }
}

if (!clientId) {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║           Inbox Cleaner - Build Script                    ║
╚═══════════════════════════════════════════════════════════╝

Usage:
  node scripts/build.js --client-id YOUR_CLIENT_ID

Example:
  node scripts/build.js --client-id 123456789-abc.apps.googleusercontent.com

This will create a 'dist' folder with the extension ready to load.
`);
  process.exit(1);
}

const ROOT_DIR = path.join(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

// Files to copy
const FILES = [
  'manifest.json',
  'background.js',
  'gmail-api.js',
  'popup.html',
  'popup.css',
  'popup.js',
  'options.html'
];

const FOLDERS = [
  'icons'
];

// Create dist folder
console.log('Creating dist folder...');
if (fs.existsSync(DIST_DIR)) {
  fs.rmSync(DIST_DIR, { recursive: true });
}
fs.mkdirSync(DIST_DIR);

// Copy files
console.log('Copying files...');
for (const file of FILES) {
  const src = path.join(ROOT_DIR, file);
  const dest = path.join(DIST_DIR, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log(`  ✓ ${file}`);
  }
}

// Copy folders
for (const folder of FOLDERS) {
  const src = path.join(ROOT_DIR, folder);
  const dest = path.join(DIST_DIR, folder);
  if (fs.existsSync(src)) {
    fs.cpSync(src, dest, { recursive: true });
    console.log(`  ✓ ${folder}/`);
  }
}

// Update manifest with Client ID
console.log('\nUpdating manifest.json with Client ID...');
const manifestPath = path.join(DIST_DIR, 'manifest.json');
let manifest = fs.readFileSync(manifestPath, 'utf8');
manifest = manifest.replace(
  'YOUR_CLIENT_ID.apps.googleusercontent.com',
  clientId
);
fs.writeFileSync(manifestPath, manifest);
console.log(`  ✓ Client ID set to: ${clientId.substring(0, 20)}...`);

console.log(`
╔═══════════════════════════════════════════════════════════╗
║                    Build Complete!                        ║
╚═══════════════════════════════════════════════════════════╝

Your extension is ready in the 'dist' folder.

Next steps:
1. Open chrome://extensions
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the 'dist' folder
5. Copy Extension ID shown under the extension
6. Add Extension ID to your OAuth client in Google Cloud Console
7. Reload the extension

Enjoy your clean inbox! 📧
`);
