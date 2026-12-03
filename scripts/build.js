'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

const ALLOWLIST_FILES = [
  'index.html',
  '_redirects',
  'manifest.webmanifest',
  'robots.txt',
  'favicon.ico',
  'icon-192.png',
  'icon-512.png',
  'logo.png',
];

const ALLOWLIST_DIRS = ['assets', 'js'];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

if (fs.existsSync(PUBLIC_DIR)) {
  fs.rmSync(PUBLIC_DIR, { recursive: true, force: true });
}
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

for (const file of ALLOWLIST_FILES) {
  const src = path.join(ROOT, file);
  if (!fs.existsSync(src)) {
    console.error(`Missing required static file: ${file}`);
    process.exit(1);
  }
  fs.copyFileSync(src, path.join(PUBLIC_DIR, file));
}

for (const dir of ALLOWLIST_DIRS) {
  const src = path.join(ROOT, dir);
  if (!fs.existsSync(src)) {
    console.error(`Missing required static directory: ${dir}`);
    process.exit(1);
  }
  copyDir(src, path.join(PUBLIC_DIR, dir));
}

console.log('PASS: Built public/ directory from allowlisted V6.4 static assets.');
