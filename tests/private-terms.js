/*
 * Loads the words that must never appear on the site or in this repository.
 * They come from the PRIVATE_TERMS environment variable (a GitHub secret in CI) or from the
 * git-ignored file tests/private-terms.txt. One term per line. Matching is case-sensitive.
 * Findings are reported as "private term 2", so the words never reach a log.
 */
'use strict';
const fs = require('fs');
const path = require('path');

function loadPrivateTerms() {
  const file = path.join(__dirname, 'private-terms.txt');
  const raw = process.env.PRIVATE_TERMS || (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  const terms = raw.split(/\r?\n/).map(t => t.trim()).filter(Boolean);
  if (!terms.length) {
    console.error('No private terms found, so the confidentiality scan cannot run.\n' +
      '  In GitHub: Settings > Secrets and variables > Actions > New repository secret, named PRIVATE_TERMS\n' +
      '  On your computer: create tests/private-terms.txt\n' +
      '  In both: one word per line.');
    process.exit(2);
  }
  return terms;
}

function findTerms(text, terms) {
  return terms.map((t, i) => (text.includes(t) ? `private term ${i + 1}` : null)).filter(Boolean);
}

module.exports = { loadPrivateTerms, findTerms };
