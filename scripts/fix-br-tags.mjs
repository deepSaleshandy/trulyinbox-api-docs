#!/usr/bin/env node

/**
 * Fix unclosed <br> tags in OpenAPI spec descriptions
 *
 * MDX requires proper XML syntax, so <br> must be <br />
 * This script fixes all instances in the OpenAPI spec files.
 */

import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

const files = [
  join(rootDir, 'openapi.json'),
  join(rootDir, 'public/openapi.json')
];

let totalReplacements = 0;

files.forEach(filePath => {
  console.log(`\nProcessing: ${filePath}`);

  try {
    // Read the file
    let content = readFileSync(filePath, 'utf8');

    // Count occurrences before
    const beforeCount = (content.match(/<br>/g) || []).length;
    console.log(`  Found ${beforeCount} unclosed <br> tags`);

    if (beforeCount === 0) {
      console.log(`  ✓ No fixes needed`);
      return;
    }

    // Replace all <br> with <br />
    // Using word boundaries to ensure we don't replace <br /> or <br/>
    content = content.replace(/<br>(?!\s*\/)/g, '<br />');

    // Verify all replacements
    const afterCount = (content.match(/<br>/g) || []).length;
    const replacements = beforeCount - afterCount;

    console.log(`  Replaced ${replacements} tags`);
    totalReplacements += replacements;

    // Write back
    writeFileSync(filePath, content, 'utf8');
    console.log(`  ✓ File updated`);

  } catch (error) {
    console.error(`  ✗ Error processing file:`, error.message);
    process.exit(1);
  }
});

console.log(`\n✓ Total replacements: ${totalReplacements}`);
console.log(`✓ All <br> tags are now properly self-closed as <br />\n`);
