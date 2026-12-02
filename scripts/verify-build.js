'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

const REQUIRED = [
  'index.html', '_redirects', 'manifest.webmanifest', 'robots.txt',
  'favicon.ico', 'icon-192.png', 'icon-512.png', 'logo.png',
  'js/auth-shell.js', 'js/judge-center.js', 'js/demandiq.js',
];

const PROHIBITED = ['tests', 'docs', 'submission', 'netlify', '.git', '.env', 'package.json'];

const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

if (!fs.existsSync(PUBLIC_DIR)) {
  console.error('FAIL: public/ does not exist. Run npm run build first.');
  process.exit(1);
}

for (const rel of REQUIRED) {
  const src = path.join(ROOT, rel);
  const pub = path.join(PUBLIC_DIR, rel);
  if (!fs.existsSync(pub)) {
    console.error(`FAIL: Missing in public/: ${rel}`);
    process.exit(1);
  }
  if (sha(src) !== sha(pub)) {
    console.error(`FAIL: Hash mismatch between source and public/: ${rel}`);
    process.exit(1);
  }
}

for (const bad of PROHIBITED) {
  if (fs.existsSync(path.join(PUBLIC_DIR, bad))) {
    console.error(`FAIL: Prohibited path found in public/: ${bad}`);
    process.exit(1);
  }
}

console.log(`PASS: Verified public/ parity (${REQUIRED.length} required files byte-identical, 0 prohibited paths).`);
